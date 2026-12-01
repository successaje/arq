import { AlertTriangle, Check, CircleDashed, Lock, X } from "lucide-react";
import type { ReactNode } from "react";
import { Spinner } from "./Spinner";
import styles from "./Status.module.css";

export type Tone = "pass" | "fail" | "warn" | "neutral" | "pending" | "sealed";

const ICON: Record<Tone, ReactNode> = {
  pass: <Check size={13} strokeWidth={2.5} aria-hidden />,
  fail: <X size={13} strokeWidth={2.5} aria-hidden />,
  warn: <AlertTriangle size={13} strokeWidth={2.25} aria-hidden />,
  neutral: <CircleDashed size={13} strokeWidth={2.25} aria-hidden />,
  pending: <Spinner size={12} />,
  sealed: <Lock size={12} strokeWidth={2.25} aria-hidden />,
};

/** Status always carries an icon AND words; never colour alone. */
export function Status({ tone, children, quiet }: { tone: Tone; children: ReactNode; quiet?: boolean }) {
  return (
    <span className={[styles.status, styles[tone], quiet && styles.quiet].filter(Boolean).join(" ")}>
      {ICON[tone]}
      <span>{children}</span>
    </span>
  );
}
