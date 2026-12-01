import { AlertTriangle, Info, ShieldCheck, XOctagon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./Callout.module.css";

type Kind = "info" | "warn" | "error" | "success";

const ICON: Record<Kind, ReactNode> = {
  info: <Info size={18} aria-hidden />,
  warn: <AlertTriangle size={18} aria-hidden />,
  error: <XOctagon size={18} aria-hidden />,
  success: <ShieldCheck size={18} aria-hidden />,
};

/** An inline message with what happened and, ideally, what to do next. */
export function Callout({
  kind = "info",
  title,
  children,
  action,
}: {
  kind?: Kind;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={`${styles.callout} ${styles[kind]}`} role={kind === "error" ? "alert" : "status"}>
      <span className={styles.icon}>{ICON[kind]}</span>
      <div className={styles.body}>
        <p className={styles.title}>{title}</p>
        {children && <div className={styles.text}>{children}</div>}
        {action && <div className={styles.action}>{action}</div>}
      </div>
    </div>
  );
}
