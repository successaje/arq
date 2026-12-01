import type { AnalyzedEmail } from "@arq/core";
import { formatDateTime } from "../../lib/format";
import { Status } from "../../ui";
import styles from "./EmailCard.module.css";

/** What the user is about to witness, and whether its signature checks out. */
export function EmailCard({ email }: { email: AnalyzedEmail }) {
  const { summary, evidence, verification, aligned } = email;
  const date = summary.date ? new Date(summary.date) : undefined;
  return (
    <article className={styles.card} aria-label="Email to witness">
      <header className={styles.head}>
        <p className={styles.from}>
          <span className={styles.name}>{summary.from.name ?? summary.from.address ?? "Unknown sender"}</span>
          {summary.from.name && summary.from.address && <span className="muted">{summary.from.address}</span>}
        </p>
        {date && !Number.isNaN(date.getTime()) && <time className="muted" dateTime={date.toISOString()}>{formatDateTime(date)}</time>}
      </header>
      <h2 className={styles.subject}>{summary.subject}</h2>
      {summary.preview && <p className={styles.preview}>{summary.preview}</p>}
      {summary.attachments > 0 && (
        <p className={styles.attach}>
          {summary.attachments} attachment{summary.attachments > 1 ? "s" : ""}, covered by the signature
        </p>
      )}
      <footer className={styles.checks}>
        <div className={styles.check}>
          <span>
            Signed by <strong>{evidence.domain}</strong>
            <span className="muted"> · {evidence.algorithm}</span>
          </span>
          {verification.status === "pass" ? <Status tone="pass">Signature valid</Status> : <Status tone="fail">Signature invalid</Status>}
        </div>
        {verification.status === "pass" && !aligned && (
          <p className={styles.note}>
            The signature comes from {evidence.domain}, the sending service, not the address in the From line. Arq records
            exactly that: this email passed through {evidence.domain} unchanged.
          </p>
        )}
      </footer>
    </article>
  );
}
