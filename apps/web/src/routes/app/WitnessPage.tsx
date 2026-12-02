import { ArrowRight, Download, ExternalLink, Link2, Plus, RotateCcw, X } from "lucide-react";
import { type CSSProperties, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RequireReady } from "../../features/onboarding/Setup";
import { downloadSealed } from "../../features/records/download";
import { parseAccount } from "../../features/records/recipients";
import { proofLink } from "../../features/records/proof";
import { useVault } from "../../features/vault/VaultProvider";
import { useWallet } from "../../features/wallet/WalletProvider";
import { EmailCard } from "../../features/witness/EmailCard";
import { SealingVisual } from "../../features/witness/SealingVisual";
import { type Stage, STAGES, useWitnessFlow } from "../../features/witness/useWitnessFlow";
import { explorerTx } from "../../lib/config";
import { formatDateTime } from "../../lib/format";
import { Button, Callout, Dropzone, ErrorCallout, Field, Input, LinkButton, Skeleton, type StepItem, Stepper, useToast, WaxSeal } from "../../ui";
import styles from "./WitnessPage.module.css";
import { isSampleDomain } from "../../features/demo/sampleKeys";

const STAGE_COPY: Record<Stage, { title: string; detail: string }> = {
  seal: { title: "Seal your private copy", detail: "Encrypting the email to your vault with ML-KEM-1024, on this device." },
  preparing: { title: "Prepare the statement", detail: "Reading your account's statement counter from QoreChain." },
  signing: { title: "Approve the statement in QoreX", detail: "QoreX signs it with your ML-DSA-87 post-quantum key." },
  checking: { title: "Check the signature", detail: "Verifying both signature layers against the key QoreChain holds for you." },
  submitting: { title: "Approve the transaction in QoreX", detail: "QoreX may ask to open a window that only allows the Arq registry." },
  confirming: { title: "Record on QoreChain", detail: "pqcVerify is checking your signature on chain. This usually takes a few seconds." },
};

function steps(current: Stage, failed: boolean): StepItem[] {
  const idx = STAGES.indexOf(current);
  // "preparing" is quick and internal: fold it into the statement step for display.
  return STAGES.filter((s) => s !== "preparing").map((s) => {
    const i = STAGES.indexOf(s);
    const at = s === current || (current === "preparing" && s === "signing");
    const state = at ? (failed ? "failed" : "active") : i < idx ? "done" : "waiting";
    return { id: s, title: STAGE_COPY[s].title, detail: STAGE_COPY[s].detail, state };
  });
}

function HowToExport() {
  return (
    <details className={styles.howto}>
      <summary>How do I get a .eml file?</summary>
      <dl>
        <div>
          <dt>Gmail (web)</dt>
          <dd>Open the email → ⋮ More → Download message.</dd>
        </div>
        <div>
          <dt>Outlook (web)</dt>
          <dd>Open the email → … → Save → Download (.eml).</dd>
        </div>
        <div>
          <dt>Apple Mail</dt>
          <dd>Select the email → File → Save As… → Format: Raw Message Source.</dd>
        </div>
        <div>
          <dt>Thunderbird</dt>
          <dd>Open the email → File → Save As → File.</dd>
        </div>
      </dl>
      <p className="muted">Phone mail apps usually can't export messages. Use a computer for this step.</p>
    </details>
  );
}

function Recipients({ value, onChange, disabled }: { value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string>();
  const add = () => {
    try {
      const { native } = parseAccount(draft);
      if (!value.includes(native)) onChange([...value, native]);
      setDraft("");
      setError(undefined);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <details className={styles.recipients} open={value.length > 0}>
      <summary>Also send a sealed copy to someone (optional)</summary>
      <p className="muted">
        A lawyer or a colleague can open it in Arq with their own vault. They need to have published an encryption key.
      </p>
      {value.length > 0 && (
        <ul className={styles.chips}>
          {value.map((r) => (
            <li key={r}>
              <span className="mono">{`${r.slice(0, 10)}…${r.slice(-6)}`}</span>
              <button type="button" aria-label={`Remove ${r}`} onClick={() => onChange(value.filter((x) => x !== r))} disabled={disabled}>
                <X size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.addRow}>
        <Field label="QoreChain address" error={error}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              mono
              value={draft}
              placeholder="qor1… or 0x…"
              disabled={disabled}
              onChange={(e) => {
                setDraft(e.target.value);
                setError(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
            />
          )}
        </Field>
        <Button variant="secondary" onClick={add} disabled={!draft.trim() || disabled} iconLeft={<Plus size={16} aria-hidden />}>
          Add
        </Button>
      </div>
    </details>
  );
}

function Flow() {
  const { account } = useWallet();
  const { vault } = useVault();
  const { phase, choose, witness, adopt, reset } = useWitnessFlow(account, vault);
  const [recipients, setRecipients] = useState<string[]>([]);
  const navigate = useNavigate();
  const toast = useToast();

  if (phase.kind === "done") {
    const r = phase.record;
    return (
      <section className={styles.done} aria-live="polite">
        <div className={styles.celebrate} aria-hidden>
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className={styles.spark} style={{ "--a": `${(360 / 14) * i}deg`, "--d": `${(i % 3) * 60}ms` } as CSSProperties} />
          ))}
          <span className={styles.stamp}>
            <WaxSeal size={124} />
          </span>
        </div>
        <p className={styles.kicker}>
          Witnessed {formatDateTime(r.witnessedAt)}
          {r.blockNumber && Number(r.blockNumber) > 0 && <span className="mono"> · block #{Number(r.blockNumber).toLocaleString("en-US")}</span>}
        </p>
        <h1 className="display">{r.subject}</h1>
        <p className={styles.doneText}>
          QoreChain checked your ML-DSA-87 signature and recorded this email's fingerprint. A copy is sealed to your vault
          {r.sharedWith.length > 0 ? ` and to ${r.sharedWith.length} other ${r.sharedWith.length === 1 ? "person" : "people"}` : ""}.
        </p>
        <div className={styles.actions}>
          <LinkButton to={`/app/r/${r.commitment}`} variant="seal" iconRight={<ArrowRight size={16} aria-hidden />}>
            View the record
          </LinkButton>
          <Button
            variant="secondary"
            iconLeft={<Link2 size={16} aria-hidden />}
            onClick={async () => {
              await navigator.clipboard.writeText(proofLink(r.commitment, r.salt, r.dkimKeyRecord)).catch(() => undefined);
              toast.show({ kind: "success", title: "Proof link copied", description: "Send it with the email. Whoever has both can check it." });
            }}
          >
            Copy proof link
          </Button>
          <Button variant="ghost" iconLeft={<Download size={16} aria-hidden />} onClick={() => downloadSealed(r.subject, r.sealed)}>
            Download sealed copy
          </Button>
          <Button variant="ghost" iconLeft={<RotateCcw size={16} aria-hidden />} onClick={reset}>
            Witness another
          </Button>
        </div>
        {/^0x[0-9a-f]{64}$/i.test(r.txHash) && (
          <a className={styles.tx} href={explorerTx(r.txHash)} target="_blank" rel="noreferrer">
            Transaction on QoreChain <ExternalLink size={13} aria-hidden />
          </a>
        )}
      </section>
    );
  }

  const email = phase.kind === "review" || phase.kind === "witnessing" || phase.kind === "failed" ? phase.email : undefined;
  const busy = phase.kind === "witnessing";

  return (
    <div className={`${styles.flow} page-enter`}>
      <header className={styles.head}>
        <h1 className="display">Witness an email</h1>
        <p className="muted">Only a salted fingerprint goes on chain. The email stays sealed to you.</p>
      </header>

      {(phase.kind === "idle" || phase.kind === "analyzing" || phase.kind === "blocked") && (
        <>
          <Dropzone
            accept=".eml,message/rfc822"
            onFile={(f) => void choose(f)}
            busy={phase.kind === "analyzing"}
            title={phase.kind === "analyzing" ? `Checking ${phase.fileName}…` : "Drop a .eml file here, or choose one"}
            hint="Checked in your browser. Nothing is uploaded."
          />
          {phase.kind === "analyzing" && (
            <div className={styles.loading} aria-hidden>
              <Skeleton height={14} width="40%" />
              <Skeleton height={28} width="70%" />
              <Skeleton height={60} />
            </div>
          )}
          {phase.kind === "blocked" && (
            <Callout kind="error" title={phase.title} action={<Button variant="secondary" onClick={reset}>Choose another email</Button>}>
              {phase.detail}
            </Callout>
          )}
          {phase.kind === "idle" && <HowToExport />}
        </>
      )}

      {email && <EmailCard email={email} />}

      {phase.kind === "review" && isSampleDomain(phase.email.signature.domain) && (
        <Callout kind="info" title="A sample email">
          Northwind Labs is Arq's fictional demo sender. Its domain is reserved, so it can never exist in DNS, and its DKIM key ships with Arq instead. Real emails are checked against
          the sender's own DNS.
        </Callout>
      )}

      {phase.kind === "review" && phase.existing && (
        <Callout
          kind="success"
          title="Already in your vault"
          action={<LinkButton to={`/app/r/${phase.existing.commitment}`}>Open the record</LinkButton>}
        >
          You witnessed this exact email on {formatDateTime(phase.existing.witnessedAt)}.
        </Callout>
      )}

      {phase.kind === "review" && !phase.existing && phase.onChain && (
        <Callout kind="success" title="You already witnessed this email" action={<Button onClick={() => void adopt()}>Save it to this device</Button>}>
          Your vault witnessed it on {formatDateTime(Number(phase.onChain.timestamp) * 1000)}, probably from another device. Save it here to
          keep a sealed copy and a proof link on this device. No transaction needed.
        </Callout>
      )}

      {phase.kind === "review" && !phase.existing && !phase.onChain && (
        <section className={styles.confirm}>
          <Recipients value={recipients} onChange={setRecipients} />
          <div className={styles.go}>
            <Button size="lg" variant="seal" className={styles.goBtn} onClick={() => void witness(recipients)}>
              Witness this email
            </Button>
            <p className="muted">Two approvals in QoreX: a statement, then a transaction.</p>
          </div>
        </section>
      )}

      {(phase.kind === "witnessing" || phase.kind === "failed") && (
        <section className={styles.progress} aria-live="polite">
          <div className={styles.progressSteps}>
            <Stepper label="Witnessing progress" steps={steps(phase.stage, phase.kind === "failed")} />
          </div>
          <SealingVisual stage={phase.stage} failed={phase.kind === "failed"} subject={phase.email.summary.subject} />
          {phase.kind === "failed" && (
            <ErrorCallout
              error={phase.error}
              action={
                <>
                  {phase.error.code === "already-witnessed" ? (
                    <Button onClick={() => navigate("/app")}>Go to your vault</Button>
                  ) : phase.recipientError ? (
                    <Button
                      onClick={() => {
                        setRecipients([]);
                        toast.show({ kind: "info", title: "Recipients removed", description: "Witness now, and share later from the record." });
                      }}
                    >
                      Remove recipients
                    </Button>
                  ) : (
                    <Button onClick={() => void witness(recipients)}>Try again</Button>
                  )}
                  <Button variant="ghost" onClick={reset}>
                    Start over
                  </Button>
                </>
              }
            />
          )}
          {busy && <p className={styles.hold}>Keep this tab open until it's recorded.</p>}
        </section>
      )}
    </div>
  );
}

export function WitnessPage() {
  return (
    <RequireReady intro="Before your first witness: connect QoreX and create your vault. It takes a minute.">
      <Flow />
    </RequireReady>
  );
}
