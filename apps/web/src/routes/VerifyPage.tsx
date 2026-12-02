import { DkimKeyNotFoundError, NoDkimSignatureError, parseDkimKeyRecord } from "@arq/core";
import { CalendarClock, Download, Link2, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { Hex } from "viem";
import { analyzeDemo, DEMO_KEY, demoEmails } from "../features/demo/demo";
import { ForgeryDemo } from "../features/demo/ForgeryDemo";
import { downloadText } from "../features/records/download";
import { parseProof, type ProofParams, proofLink } from "../features/records/proof";
import { checkEvidence, type EvidenceCheck } from "../features/verify/checkEvidence";
import { reportFileName, verificationReport } from "../features/verify/report";
import { VerdictPanel } from "../features/verify/VerdictPanel";
import { EmailCard } from "../features/witness/EmailCard";
import { findWitnessTx } from "../lib/chain";
import { config } from "../lib/config";
import { Button, Callout, Dropzone, Field, Input, Skeleton, Status } from "../ui";
import styles from "./VerifyPage.module.css";

const today = () => new Date().toISOString().slice(0, 10);

type Run =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "done"; check: EvidenceCheck; usedCarriedKey: boolean; checkedAt: Date }
  | { kind: "error"; title: string; detail: string };

/**
 * Public, no account, no server: the email and its proof link in, a verdict out.
 * Everything runs in the visitor's browser against QoreChain's public RPC.
 */
export function VerifyPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [proof, setProof] = useState<ProofParams>(() => parseProof(window.location.hash));
  const [proofText, setProofText] = useState("");
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array }>();
  const [cutoff, setCutoff] = useState(today());
  const [run, setRun] = useState<Run>({ kind: "idle" });
  const [savingReport, setSavingReport] = useState(false);

  /**
   * Opening another proof link while the checker is showing (pasting it into the
   * address bar, or following it from another page) changes only the fragment, so
   * nothing reloads. Pick the new link up, and re-check a loaded email against it.
   */
  useEffect(() => {
    const next = parseProof(hash);
    if (!next.salt) return;
    setProof((current) =>
      current.commitment === next.commitment && current.salt === next.salt && current.keyRecord === next.keyRecord ? current : next,
    );
    setProofText("");
  }, [hash]);

  const fromLink = !!proof.commitment;
  const cutoffMs = useMemo(() => new Date(`${cutoff}T23:59:59`).getTime(), [cutoff]);

  const check = useCallback(async () => {
    if (!file || !proof.salt) return;
    setRun({ kind: "checking" });
    try {
      const key = proof.keyRecord ? parseDkimKeyRecord(proof.keyRecord) : undefined;
      const result = await checkEvidence(file.bytes, proof.salt, key);
      if (proof.commitment && result.commitment.toLowerCase() !== proof.commitment.toLowerCase()) {
        return setRun({
          kind: "error",
          title: "This proof link belongs to a different email",
          detail: "The link's fingerprint doesn't match this email. Check that you have the right file, or ask the sender for the matching link.",
        });
      }
      setRun({ kind: "done", check: result, usedCarriedKey: !!key, checkedAt: new Date() });
    } catch (err) {
      setRun({
        kind: "error",
        ...(err instanceof NoDkimSignatureError
          ? { title: "This email isn't signed", detail: err.message }
          : err instanceof DkimKeyNotFoundError
            ? { title: "The sender's key is no longer published", detail: "Ask for the full proof link: it carries the key as it was when witnessed, and QoreChain confirms it." }
            : { title: "Couldn't check this email", detail: "The file may not be an email, or the network didn't answer. Try again." }),
      });
    }
  }, [file, proof]);

  useEffect(() => {
    if (file && proof.salt) void check();
  }, [file, proof, check]);

  /**
   * Load the public demo as each party would present it: the original with its
   * real proof link, or the forgery with a link built the same way (the forger can
   * compute one, but nothing on chain matches it).
   */
  const loadDemo = async (which: "original" | "forged") => {
    const demo = await analyzeDemo(which);
    setProofText("");
    setProof({ commitment: demo.commitment, salt: demo.salt, keyRecord: DEMO_KEY.raw });
    setFile({ name: which === "original" ? "northwind-offer.eml" : "northwind-offer-forged.eml", bytes: demoEmails[which] });
    document.getElementById("check-inputs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const reset = () => {
    setFile(undefined);
    setRun({ kind: "idle" });
  };

  /** Drop the loaded proof link (from the URL or the demo) so another can be pasted. */
  const clearProof = () => {
    setProof({});
    setProofText("");
    setRun({ kind: "idle" });
    // Otherwise a reload would bring the old link back from the fragment.
    if (window.location.hash) navigate({ hash: "" }, { replace: true });
  };

  /** A plain-text record of this check to keep with the email (built in the browser). */
  const downloadReport = async (done: Extract<Run, { kind: "done" }>) => {
    setSavingReport(true);
    try {
      let txHash: Hex | undefined;
      if (done.check.witness?.found) {
        // Best effort: without it the report still names the block and the registry.
        txHash = await findWitnessTx(done.check.commitment, done.check.witness.blockNumber).catch(() => undefined);
      }
      const text = verificationReport({
        check: done.check,
        cutoffMs,
        checkedAt: done.checkedAt,
        usedCarriedKey: done.usedCarriedKey,
        proofLink: proof.salt ? proofLink(done.check.commitment, proof.salt, proof.keyRecord) : undefined,
        txHash,
        network: {
          label: config.networkLabel,
          chainId: config.chainId,
          evmChainId: config.evmChainId,
          evmRpc: config.evmRpc,
          explorer: config.explorer,
          registry: config.registry,
        },
      });
      downloadText(reportFileName(done.check, done.checkedAt), text, "text/plain;charset=utf-8");
    } finally {
      setSavingReport(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={`${styles.head} page-enter`}>
        <p className={styles.eyebrow}>Public checker · no account needed</p>
        <h1 className="display">Check a witnessed email</h1>
        <p className={styles.lede}>
          Was this exact email signed by its sender and witnessed before you stopped trusting RSA? Everything below runs in your
          browser against QoreChain.
        </p>
      </header>

      <div className={styles.grid}>
        <section className={styles.inputs} aria-label="What to check" id="check-inputs">
          <div className={styles.block}>
            <h2>
              <span className={styles.num}>1</span> The proof link
            </h2>
            {fromLink ? (
              <div className={styles.linkLoaded}>
                <Status tone="sealed">Proof link loaded</Status>
                <span className="mono muted">{`${proof.commitment!.slice(0, 12)}…${proof.commitment!.slice(-6)}`}</span>
                {proof.keyRecord && <span className="muted">· carries the sender's key</span>}
                <Button variant="ghost" size="sm" iconLeft={<RotateCcw size={14} aria-hidden />} onClick={clearProof}>
                  Use another link
                </Button>
              </div>
            ) : (
              <Field label="Paste the proof link (or just the salt)" hint="The person who witnessed the email can copy it from their Arq vault.">
                {({ id, describedBy }) => (
                  <Input
                    id={id}
                    aria-describedby={describedBy}
                    mono
                    placeholder="https://…/verify#c=0x…&s=0x…"
                    value={proofText}
                    onChange={(e) => {
                      setProofText(e.target.value);
                      setProof(parseProof(e.target.value));
                    }}
                  />
                )}
              </Field>
            )}
            {!fromLink && proofText && !proof.salt && <p className={styles.bad}>That doesn't look like an Arq proof link.</p>}
          </div>

          <div className={styles.block}>
            <h2>
              <span className={styles.num}>2</span> The email
            </h2>
            {file ? (
              <div className={styles.file}>
                <span className="mono">{file.name}</span>
                <Button variant="ghost" size="sm" iconLeft={<RotateCcw size={14} aria-hidden />} onClick={reset}>
                  Change
                </Button>
              </div>
            ) : (
              <Dropzone
                accept=".eml,message/rfc822"
                onFile={async (f) => setFile({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })}
                title="Drop the .eml file"
                hint="It never leaves your browser."
              />
            )}
          </div>

          <div className={styles.block}>
            <h2>
              <span className={styles.num}>3</span> Your cutoff
            </h2>
            <Field label="Trust only witnesses made on or before" hint="Pick the day you stopped trusting RSA signatures. Today is fine until then.">
              {({ id, describedBy }) => (
                <Input id={id} aria-describedby={describedBy} type="date" value={cutoff} max={today()} onChange={(e) => setCutoff(e.target.value || today())} />
              )}
            </Field>
          </div>
        </section>

        <section className={styles.result} aria-label="Result" aria-live="polite">
          {run.kind === "idle" && (
            <div className={styles.waiting}>
              <CalendarClock size={22} aria-hidden />
              <p>
                {!proof.salt && !file
                  ? "Add the proof link and the email to see the verdict."
                  : !proof.salt
                    ? "Now add the proof link."
                    : "Now add the email."}
              </p>
            </div>
          )}
          {run.kind === "checking" && (
            <div className={styles.loading}>
              <Skeleton height={64} />
              <Skeleton height={14} width="70%" />
              <Skeleton height={14} width="50%" />
            </div>
          )}
          {run.kind === "error" && (
            <Callout kind="error" title={run.title} action={<Button variant="secondary" onClick={reset}>Try another email</Button>}>
              {run.detail}
            </Callout>
          )}
          {run.kind === "done" && (
            <>
              <VerdictPanel check={run.check} cutoff={cutoffMs} />
              <EmailCard email={run.check.email} />
              {run.usedCarriedKey && run.check.keyMatches && (
                <p className={styles.fine}>
                  Checked with the sender's DKIM key carried in the proof link. QoreChain confirmed it's the key the witness recorded.
                </p>
              )}
              <div className={styles.report}>
                <Button
                  variant="secondary"
                  size="sm"
                  iconLeft={<Download size={14} aria-hidden />}
                  loading={savingReport}
                  loadingLabel="Preparing the report…"
                  onClick={() => void downloadReport(run)}
                >
                  Download the report
                </Button>
                <span className={styles.fine}>A plain-text record of this check, to keep with the email.</span>
              </div>
            </>
          )}
        </section>
      </div>

      <section className={styles.demo} aria-labelledby="demo-title">
        <div>
          <h2 id="demo-title" className="display">
            No email to hand? Watch a forgery get caught.
          </h2>
          <p className="muted">
            Two offers from the same company. Both carry a valid DKIM signature, because the forger has the company's key. Only one
            was witnessed before that key fell.
          </p>
          <div className={styles.demoActions}>
            <Button variant="secondary" onClick={() => void loadDemo("original")}>
              Check the original
            </Button>
            <Button variant="secondary" onClick={() => void loadDemo("forged")}>
              Check the forgery
            </Button>
          </div>
          <p className={styles.fine}>Loads the email and its proof link into the checker above, exactly as a witness would send them.</p>
          {!config.registry && (
            <p className={styles.fine}>
              <Link2 size={13} aria-hidden /> This build isn't connected to a registry, so the witness lookup is unavailable.
            </p>
          )}
        </div>
        <ForgeryDemo compact />
      </section>
    </div>
  );
}
