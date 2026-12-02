import type { ReactNode } from "react";
import { formatDateTime } from "../../lib/format";
import { Hash, Status } from "../../ui";
import type { EvidenceCheck } from "./checkEvidence";
import styles from "./VerdictPanel.module.css";
import { describeVerdict } from "./verdictCopy";

export function VerdictPanel({ check, cutoff, witnessLabel }: { check: EvidenceCheck; cutoff: number; witnessLabel?: ReactNode }) {
  const c = describeVerdict(check, cutoff);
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
