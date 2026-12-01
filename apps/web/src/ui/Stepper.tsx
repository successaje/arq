import { Check, X } from "lucide-react";
import type { ReactNode } from "react";
import { Spinner } from "./Spinner";
import styles from "./Stepper.module.css";

export type StepState = "waiting" | "active" | "done" | "failed";

export interface StepItem {
  id: string;
  title: ReactNode;
  /** Shown while active or failed: what is happening / what went wrong */
  detail?: ReactNode;
  state: StepState;
}

/** Staged progress for multi-step work (sealing → signing → confirming). */
export function Stepper({ steps, label }: { steps: StepItem[]; label: string }) {
  return (
    <ol className={styles.steps} aria-label={label}>
      {steps.map((s, i) => (
        <li key={s.id} className={`${styles.step} ${styles[s.state]}`} aria-current={s.state === "active" ? "step" : undefined}>
          <span className={styles.marker} aria-hidden>
            {s.state === "done" ? (
              <Check size={14} strokeWidth={2.75} />
            ) : s.state === "failed" ? (
              <X size={14} strokeWidth={2.75} />
            ) : s.state === "active" ? (
              <Spinner size={14} />
            ) : (
              <span className={styles.index}>{i + 1}</span>
            )}
          </span>
          <div className={styles.body}>
            <span className={styles.title}>{s.title}</span>
            {s.detail && (s.state === "active" || s.state === "failed") && <span className={styles.detail}>{s.detail}</span>}
          </div>
          <span className="visually-hidden">
            {s.state === "done" ? "done" : s.state === "failed" ? "failed" : s.state === "active" ? "in progress" : "not started"}
          </span>
        </li>
      ))}
    </ol>
  );
}
