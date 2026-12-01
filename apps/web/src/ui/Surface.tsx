import { Check, Copy } from "lucide-react";
import { type ReactNode, useState } from "react";
import styles from "./Surface.module.css";

/** A bordered surface. Use sparingly: not everything needs a box. */
export function Panel({ children, className, as: Tag = "section", pad = true }: { children: ReactNode; className?: string; as?: "section" | "div" | "article"; pad?: boolean }) {
  return <Tag className={[styles.panel, pad && styles.pad, className].filter(Boolean).join(" ")}>{children}</Tag>;
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={styles.empty}>
      {icon && <div className={styles.emptyIcon}>{icon}</div>}
      <h3 className={styles.emptyTitle}>{title}</h3>
      {children && <p className={styles.emptyText}>{children}</p>}
      {action && <div className={styles.emptyAction}>{action}</div>}
    </div>
  );
}

export function Skeleton({ width = "100%", height = 14, radius = 4 }: { width?: number | string; height?: number; radius?: number }) {
  return <span className={styles.skeleton} style={{ width, height, borderRadius: radius }} aria-hidden />;
}

/** Copy-to-clipboard with visible confirmation. */
export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={styles.copy}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          /* clipboard blocked: leave the value selectable */
        }
      }}
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied" : label}
    >
      {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
    </button>
  );
}

/** A long hex value, middle-truncated, selectable, with copy. */
export function Hash({ value, head = 10, tail = 8, copy = true }: { value: string; head?: number; tail?: number; copy?: boolean }) {
  const short = value.length > head + tail + 1 ? `${value.slice(0, head)}…${value.slice(-tail)}` : value;
  return (
    <span className={styles.hash}>
      <span className="mono" title={value}>
        {short}
      </span>
      {copy && <CopyButton value={value} label="Copy full value" />}
    </span>
  );
}

/** Label/value rows for details panels. */
export function Details({ rows }: { rows: { label: ReactNode; value: ReactNode }[] }) {
  return (
    <dl className={styles.details}>
      {rows.map((r, i) => (
        <div key={i} className={styles.row}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
