import { type ArqBundleV1, base64ToBytes, openSealedFile, parseDkimKeyRecord, parseSealedFile } from "@arq/core";
import { Download, RotateCcw, Save } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { RequireReady } from "../../features/onboarding/Setup";
import { downloadEml } from "../../features/records/download";
import { getRecord, saveRecord } from "../../features/records/store";
import { useVault } from "../../features/vault/VaultProvider";
import { checkEvidence, type EvidenceCheck } from "../../features/verify/checkEvidence";
import { VerdictPanel } from "../../features/verify/VerdictPanel";
import { useWallet } from "../../features/wallet/WalletProvider";
import { EmailCard } from "../../features/witness/EmailCard";
import { Button, Callout, Dropzone, Hash, Skeleton, useToast } from "../../ui";
import styles from "./OpenPage.module.css";

type State =
  | { kind: "idle" }
  | { kind: "opening"; name: string }
  | { kind: "error"; title: string; detail: string }
  | { kind: "opened"; bundle: ArqBundleV1; check: EvidenceCheck; sealed: ReturnType<typeof parseSealedFile> };

function Open() {
  const { account } = useWallet();
  const { vault } = useVault();
  const [state, setState] = useState<State>({ kind: "idle" });
  const toast = useToast();
  const navigate = useNavigate();

  const onFile = async (file: File) => {
    if (!vault) return;
    setState({ kind: "opening", name: file.name });
    try {
      const sealed = parseSealedFile(await file.text());
      const bundle = openSealedFile(sealed, vault.keys);
      // Check against the DKIM key as it was when witnessed (carried in the bundle).
      const check = await checkEvidence(base64ToBytes(bundle.emlBase64), bundle.salt, parseDkimKeyRecord(bundle.dkimKeyRecord));
      setState({ kind: "opened", bundle, check, sealed });
    } catch (err) {
      setState({ kind: "error", title: "Couldn't open that file", detail: (err as Error).message });
    }
  };

  const mine = state.kind === "opened" && state.bundle.witnessedBy.toLowerCase() === account?.evm.toLowerCase();

  const save = async () => {
    if (state.kind !== "opened" || !account) return;
    const { bundle, check, sealed } = state;
    const witness = check.witness;
    if (!witness?.found) return;
    if (await getRecord(bundle.commitment)) return navigate(`/app/r/${bundle.commitment}`);
    await saveRecord({
      commitment: bundle.commitment,
      salt: bundle.salt,
      account: account.evm,
      chainId: bundle.chainId,
      registry: bundle.registry,
      subject: check.email.summary.subject,
      fromName: check.email.summary.from.name,
      fromAddress: check.email.summary.from.address,
      domain: bundle.evidence.domain,
      selector: bundle.evidence.selector,
      algorithm: bundle.evidence.algorithm,
      emailDate: check.email.summary.date,
      dkimKeyHash: bundle.evidence.dkimKeyHash,
      selectorHash: bundle.evidence.selectorHash,
      dkimKeyRecord: bundle.dkimKeyRecord,
      witnessedAt: Number(witness.timestamp) * 1000,
      blockNumber: witness.blockNumber.toString(),
      txHash: "0x",
      sealed,
      sharedWith: [],
      createdAt: Date.now(),
    });
    toast.show({ kind: "success", title: "Saved to your vault" });
    navigate(`/app/r/${bundle.commitment}`);
  };

  return (
    <div className={`${styles.page} page-enter`}>
      <header className={styles.head}>
        <h1 className="display">Open a sealed copy</h1>
        <p className="muted">Someone sent you an .arq file. It opens only with your vault, on this device.</p>
      </header>

      {(state.kind === "idle" || state.kind === "opening" || state.kind === "error") && (
        <Dropzone
          accept=".arq,application/json"
          onFile={(f) => void onFile(f)}
          busy={state.kind === "opening"}
          title={state.kind === "opening" ? `Opening ${state.name}…` : "Drop an .arq file here, or choose one"}
          hint="Decrypted in your browser with ML-KEM-1024. Then Arq checks its witness on QoreChain."
        />
      )}
      {state.kind === "opening" && <Skeleton height={140} />}
      {state.kind === "error" && (
        <Callout kind="error" title={state.title} action={<Button variant="secondary" onClick={() => setState({ kind: "idle" })}>Try another file</Button>}>
          {state.detail}
        </Callout>
      )}

      {state.kind === "opened" && (
        <>
          <EmailCard email={state.check.email} />
          <VerdictPanel check={state.check} cutoff={Date.now()} witnessLabel={mine ? "You" : <Hash value={state.bundle.witnessedBy} />} />
          <div className={styles.actions}>
            <Button variant="secondary" iconLeft={<Download size={16} aria-hidden />} onClick={() => downloadEml(state.bundle.subject, state.bundle.emlBase64, base64ToBytes)}>
              Download the email
            </Button>
            {mine && state.check.witness?.found && (
              <Button iconLeft={<Save size={16} aria-hidden />} onClick={() => void save()}>
                Save to my vault
              </Button>
            )}
            <Button variant="ghost" iconLeft={<RotateCcw size={16} aria-hidden />} onClick={() => setState({ kind: "idle" })}>
              Open another
            </Button>
          </div>
          <p className={styles.note}>
            Checked against today's date as the cutoff. To pick your own cutoff, use the public checker with the email and its proof
            link.
          </p>
        </>
      )}
    </div>
  );
}

export function OpenPage() {
  return (
    <RequireReady intro="Sealed copies open with your vault. Set it up first.">
      <Open />
    </RequireReady>
  );
}
