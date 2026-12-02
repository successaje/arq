import type { ReactNode } from "react";
import { formatDateTime } from "../../lib/format";
import { Hash, Status } from "../../ui";
import { type EvidenceCheck, type Verdict, verdictFor } from "./checkEvidence";
import styles from "./VerdictPanel.module.css";

const COPY: Record<Verdict, { title: string; text: string; tone: "pass" | "fail" | "warn" | "neutral" }> = {
  authentic: {
    title: "Authentic",
    text: "This exact signed email was witnessed with a post-quantum key before your cutoff. A key broken later can't have produced it.",
    tone: "pass",
  },
  "after-cutoff": {
    title: "Witnessed, but after your cutoff",
    text: "The witness is real, but it was made after the date you chose, so it can't rule out a forgery made with a broken key.",
    tone: "warn",
  },
  "not-witnessed": {
    title: "No witness found",
    text: "Nobody recorded this email and salt on QoreChain. Check that you have the right salt or proof link. Without a witness, the DKIM signature alone can't be trusted after Q-Day.",
    tone: "fail",
  },
  mismatch: {
    title: "The witness doesn't match this email",
    text: "A witness exists, but it recorded a different DKIM key or selector than this email was signed with. Treat the email as unproven.",
    tone: "fail",
  },
  invalid: {
    title: "The signature doesn't check out",
    text: "This email's DKIM signature is invalid: it was changed after the sender signed it, or it isn't the original message.",
    tone: "fail",
  },
  unknown: {
    title: "Couldn't reach QoreChain",
    text: "The email's signature is fine, but the witness lookup failed. Try again in a moment.",
    tone: "neutral",
  },
};

export function VerdictPanel({ check, cutoff, witnessLabel }: { check: EvidenceCheck; cutoff: number; witnessLabel?: ReactNode }) {
  const v = verdictFor(check, cutoff);
  const notConfigured = (check.chainError as Error | undefined)?.name === "RegistryNotConfiguredError";
  const c = notConfigured
    ? { title: "Witness lookup isn't available here", text: "This build of Arq isn't connected to a registry, so the witness can't be looked up. The email's own signature checks out.", tone: "neutral" as const }
    : COPY[v];
  const w = check.witness;
  return (
    <section className={`${styles.panel} ${styles[c.tone]}`} aria-live="polite">
      <div className={styles.verdict}>
        <p className={styles.title}>{c.title}</p>
        <p className={styles.text}>{c.text}</p>
      </div>
      <ul className={styles.checks}>
        <li>
          <span>DKIM signature from {check.email.evidence.domain}</span>
          {check.dkimValid ? <Status tone="pass">Valid</Status> : <Status tone="fail">Invalid</Status>}
        </li>
        <li>
          <span>Witness on QoreChain</span>
          {check.chainError ? (
            <Status tone="neutral">Unavailable</Status>
          ) : w?.found ? (
            <Status tone="sealed">{formatDateTime(Number(w.timestamp) * 1000)}</Status>
          ) : (
            <Status tone="fail">None</Status>
          )}
        </li>
        {w?.found && (
          <li>
            <span>Witness recorded the same signing key</span>
            {check.keyMatches ? <Status tone="pass">Yes</Status> : <Status tone="fail">No</Status>}
          </li>
        )}
        {w?.found && (
          <li>
            <span>Witnessed by</span>
            {witnessLabel ?? <Hash value={w.witness} />}
          </li>
        )}
      </ul>
    </section>
  );
}
