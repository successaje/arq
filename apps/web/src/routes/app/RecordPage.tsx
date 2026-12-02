import { type ArqBundleV1, base64ToBytes, openSealedFile, sealBundle, summarizeEmail, type EmailSummary } from "@arq/core";
import { ArrowLeft, Download, ExternalLink, FileText, Link2, Send, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { RequireReady } from "../../features/onboarding/Setup";
import { downloadEml, downloadSealed } from "../../features/records/download";
import { proofLink } from "../../features/records/proof";
import { parseAccount, resolveRecipient } from "../../features/records/recipients";
import { deleteRecord, type EvidenceRecord, getRecord, saveRecord } from "../../features/records/store";
import { useVault } from "../../features/vault/VaultProvider";
import { useWallet } from "../../features/wallet/WalletProvider";
import { readWitness, type WitnessRecord } from "../../lib/chain";
import { config, explorerAddress, explorerTx } from "../../lib/config";
import { formatDateTime } from "../../lib/format";
import { Button, Callout, Details, Dialog, EmptyState, Field, Hash, Input, LinkButton, Skeleton, Status, useToast } from "../../ui";
import styles from "./RecordPage.module.css";

function ChainStatus({ w }: { w: WitnessRecord | null | undefined }) {
  if (w === undefined) return <Status tone="pending">Checking QoreChain</Status>;
  if (w === null) return <Status tone="warn">Couldn't reach QoreChain</Status>;
  return w.found ? <Status tone="pass">Confirmed on QoreChain</Status> : <Status tone="warn">Not found on this network</Status>;
}

function OpenDialog({ open, onClose, bundle }: { open: boolean; onClose: () => void; bundle?: ArqBundleV1 }) {
  const [summary, setSummary] = useState<EmailSummary>();
  useEffect(() => {
    if (bundle) void summarizeEmail(base64ToBytes(bundle.emlBase64)).then(setSummary);
  }, [bundle]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Your sealed copy"
      description="Decrypted on this device with your vault key. Nothing was sent anywhere."
      footer={
        bundle && (
          <Button
            iconLeft={<Download size={16} aria-hidden />}
            onClick={() => downloadEml(bundle.subject, bundle.emlBase64, base64ToBytes)}
          >
            Download .eml
          </Button>
        )
      }
    >
      {!summary ? (
        <Skeleton height={120} />
      ) : (
        <div className={styles.letter}>
          <p className="muted">
            {summary.from.name ?? summary.from.address} {summary.date && `· ${formatDateTime(new Date(summary.date))}`}
          </p>
          <p className={styles.letterSubject}>{summary.subject}</p>
          <p className={styles.letterBody}>{summary.preview}</p>
        </div>
      )}
    </Dialog>
  );
}

function ShareDialog({ open, onClose, record, onShared }: { open: boolean; onClose: () => void; record: EvidenceRecord; onShared: (r: EvidenceRecord) => void }) {
  const { vault } = useVault();
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const share = async () => {
    if (!vault) return;
    setBusy(true);
    setError(undefined);
    try {
      parseAccount(address);
      const recipient = await resolveRecipient(address);
      const bundle = openSealedFile(record.sealed, vault.keys);
      const previous = await Promise.all(record.sharedWith.map((a) => resolveRecipient(a).catch(() => undefined)));
      const sealed = sealBundle(bundle, [vault.keys, ...previous.filter((p): p is NonNullable<typeof p> => !!p), recipient]);
      const updated = { ...record, sealed, sharedWith: Array.from(new Set([...record.sharedWith, recipient.native])) };
      await saveRecord(updated);
      downloadSealed(record.subject, sealed);
      onShared(updated);
      toast.show({ kind: "success", title: "Sealed copy ready", description: "Send the downloaded .arq file to them. Only their vault can open it." });
      setAddress("");
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Send a sealed copy"
      description="Arq seals the email to their published key and downloads a .arq file. Send it however you like: only their vault can open it."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void share()} loading={busy} loadingLabel="Sealing…" disabled={!address.trim()} iconLeft={<Send size={16} aria-hidden />}>
            Seal and download
          </Button>
        </>
      }
    >
      <Field label="Their QoreChain address" hint="They need to have published an encryption key in Arq or QoreChain." error={error}>
        {({ id, describedBy, invalid }) => (
          <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} mono value={address} placeholder="qor1… or 0x…" onChange={(e) => setAddress(e.target.value)} />
        )}
      </Field>
    </Dialog>
  );
}

function Record() {
  const { commitment = "" } = useParams();
  const { account } = useWallet();
  const { vault } = useVault();
  const navigate = useNavigate();
  const toast = useToast();
  const [record, setRecord] = useState<EvidenceRecord | null>();
  const [chain, setChain] = useState<WitnessRecord | null>();
  const [bundle, setBundle] = useState<ArqBundleV1>();
  const [dialog, setDialog] = useState<"open" | "share" | "remove">();

  const load = useCallback(async () => {
    setRecord((await getRecord(commitment)) ?? null);
    if (!/^0x[0-9a-fA-F]{64}$/.test(commitment) || !config.registry) return setChain(null);
    setChain(await readWitness(commitment as `0x${string}`).catch(() => null));
  }, [commitment]);

  useEffect(() => {
    void load();
  }, [load]);

  if (record === undefined) {
    return (
      <div className={styles.page} aria-busy="true">
        <Skeleton width="60%" height={36} />
        <Skeleton width="40%" height={16} />
        <Skeleton height={160} />
      </div>
    );
  }

  if (record === null) {
    const mine = chain?.found && chain.witness.toLowerCase() === account?.evm.toLowerCase();
    return (
      <div className={`${styles.page} page-enter`}>
        <LinkButton to="/app" variant="ghost" size="sm" iconLeft={<ArrowLeft size={16} aria-hidden />}>
          Your evidence
        </LinkButton>
        {mine ? (
          <EmptyState
            icon={<FileText size={22} aria-hidden />}
            title="Witnessed on another device"
            action={
              <div className={styles.actions}>
                <LinkButton to="/app/witness">Drop the email</LinkButton>
                <LinkButton to="/app/open" variant="secondary">
                  Open its sealed copy
                </LinkButton>
              </div>
            }
          >
            Your vault witnessed this on {formatDateTime(Number(chain!.timestamp) * 1000)}. Drop the original email, or open its
            sealed copy, to restore its details on this device.
          </EmptyState>
        ) : (
          <EmptyState icon={<FileText size={22} aria-hidden />} title="No record here" action={<LinkButton to="/app">Back to your evidence</LinkButton>}>
            This device has no record with that fingerprint, and your account has no witness for it on QoreChain.
          </EmptyState>
        )}
      </div>
    );
  }

  const openCopy = () => {
    if (!vault) return;
    try {
      setBundle(openSealedFile(record.sealed, vault.keys));
      setDialog("open");
    } catch (err) {
      toast.show({ kind: "error", title: "Couldn't open the sealed copy", description: (err as Error).message });
    }
  };

  return (
    <div className={`${styles.page} page-enter`}>
      <LinkButton to="/app" variant="ghost" size="sm" iconLeft={<ArrowLeft size={16} aria-hidden />}>
        Your evidence
      </LinkButton>

      <header className={styles.head}>
        <p className={styles.kicker}>Witnessed {formatDateTime(record.witnessedAt)}</p>
        <h1 className="display">{record.subject}</h1>
        <p className="muted">
          From {record.fromName ?? record.fromAddress ?? record.domain}
          {record.emailDate && ` · sent ${formatDateTime(new Date(record.emailDate))}`}
        </p>
        <div className={styles.statuses}>
          <Status tone="sealed">Sealed to your vault</Status>
          <ChainStatus w={chain} />
        </div>
      </header>

      <div className={styles.actions}>
        <Button
          iconLeft={<Link2 size={16} aria-hidden />}
          onClick={async () => {
            await navigator.clipboard.writeText(proofLink(record.commitment, record.salt, record.dkimKeyRecord)).catch(() => undefined);
            toast.show({ kind: "success", title: "Proof link copied", description: "Send it with the email. Whoever has both can check it." });
          }}
        >
          Copy proof link
        </Button>
        <Button variant="secondary" iconLeft={<FileText size={16} aria-hidden />} onClick={openCopy}>
          Open sealed copy
        </Button>
        <Button variant="secondary" iconLeft={<Send size={16} aria-hidden />} onClick={() => setDialog("share")}>
          Send a sealed copy
        </Button>
        <Button variant="ghost" iconLeft={<Download size={16} aria-hidden />} onClick={() => downloadSealed(record.subject, record.sealed)}>
          Download .arq
        </Button>
      </div>

      {chain && !chain.found && (
        <Callout kind="warn" title="QoreChain doesn't show this witness">
          This record says it was witnessed on {record.chainId}, but the registry this app uses has no entry for it. If you
          switched networks or registry deployments, switch back to check it.
        </Callout>
      )}

      <section className={styles.details} aria-labelledby="details-title">
        <h2 id="details-title">Evidence details</h2>
        <Details
          rows={[
            { label: "Signed by", value: `${record.domain} (${record.algorithm})` },
            { label: "Key published at", value: <span className="mono">{`${record.selector}._domainkey.${record.domain}`}</span> },
            { label: "DKIM key fingerprint", value: <Hash value={record.dkimKeyHash} /> },
            { label: "Commitment on chain", value: <Hash value={record.commitment} /> },
            {
              label: "Recorded in",
              value: /^0x[0-9a-f]{64}$/i.test(record.txHash) ? (
                <a href={explorerTx(record.txHash)} target="_blank" rel="noreferrer" className={styles.ext}>
                  Block {record.blockNumber} <ExternalLink size={13} aria-hidden />
                </a>
              ) : (
                `Block ${record.blockNumber}`
              ),
            },
            {
              label: "Registry",
              value: (
                <a href={explorerAddress(record.registry)} target="_blank" rel="noreferrer" className={styles.ext}>
                  <Hash value={record.registry} copy={false} /> <ExternalLink size={13} aria-hidden />
                </a>
              ),
            },
            { label: "Sealed copy shared with", value: record.sharedWith.length ? record.sharedWith.map((a) => <Hash key={a} value={a} head={10} tail={6} />) : "Only you" },
          ]}
        />
      </section>

      <div className={styles.remove}>
        <Button variant="ghost" size="sm" iconLeft={<Trash2 size={14} aria-hidden />} onClick={() => setDialog("remove")}>
          Remove from this device
        </Button>
      </div>

      <OpenDialog open={dialog === "open"} onClose={() => setDialog(undefined)} bundle={bundle} />
      <ShareDialog open={dialog === "share"} onClose={() => setDialog(undefined)} record={record} onShared={setRecord} />
      <Dialog
        open={dialog === "remove"}
        onClose={() => setDialog(undefined)}
        title="Remove this record from this device?"
        description="The witness stays on QoreChain. You'll lose this device's sealed copy unless you've downloaded it. Dropping the email again restores the record."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(undefined)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                await deleteRecord(record.commitment);
                navigate("/app");
              }}
            >
              Remove
            </Button>
          </>
        }
      />
    </div>
  );
}

export function RecordPage() {
  return (
    <RequireReady intro="Connect QoreX and unlock your vault to see this record.">
      <Record />
    </RequireReady>
  );
}
