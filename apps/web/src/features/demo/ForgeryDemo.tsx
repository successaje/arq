import { useEffect, useId, useState } from "react";
import { config } from "../../lib/config";
import type { WitnessRecord } from "../../lib/chain";
import { formatDate } from "../../lib/format";
import { Skeleton, Status } from "../../ui";
import { analyzeDemo, type DemoCase } from "./demo";
import styles from "./ForgeryDemo.module.css";

type Which = "original" | "forged";

interface Loaded {
  original: DemoCase;
  forged: DemoCase;
  witness?: WitnessRecord | null; // null = lookup unavailable
}

function salaryLine(c: DemoCase): string {
  return c.analysis.summary.preview.split("\n").find((l) => l.startsWith("Your base salary")) ?? "";
}

/**
 * Two emails from the same domain, both with a valid DKIM signature. One was
 * forged with the domain's recovered key. Everything below is computed live in
 * the visitor's browser: DKIM verification, the commitment, and the chain lookup.
 */
export function ForgeryDemo({ compact }: { compact?: boolean }) {
  const [data, setData] = useState<Loaded>();
  const [which, setWhich] = useState<Which>("original");
  const tabId = useId();

  useEffect(() => {
    let live = true;
    (async () => {
      const [original, forged] = await Promise.all([analyzeDemo("original"), analyzeDemo("forged")]);
      if (!live) return;
      setData({ original, forged });
      let witness: WitnessRecord | null = null;
      if (config.registry) {
        try {
          // viem loads after first paint: the landing page renders without it.
          const { readWitness } = await import("../../lib/chain");
          witness = await readWitness(original.commitment);
        } catch {
          witness = null;
        }
      }
      if (live) setData({ original, forged, witness });
    })();
    return () => {
      live = false;
    };
  }, []);

  const c = data?.[which];
  const witnessed = which === "original" && data?.witness?.found;

  return (
    <figure className={`${styles.demo} ${compact ? styles.compact : ""}`} aria-label="Live demonstration: an original email and a forgery">
      <div className={styles.tabs} role="tablist" aria-label="Choose an email">
        {(["original", "forged"] as const).map((w) => (
          <button
            key={w}
            role="tab"
            id={`${tabId}-${w}`}
            aria-selected={which === w}
            aria-controls={`${tabId}-panel`}
            className={styles.tab}
            onClick={() => setWhich(w)}
          >
            {w === "original" ? "The original" : "A forgery made in 2033"}
          </button>
        ))}
      </div>

      <div id={`${tabId}-panel`} role="tabpanel" aria-labelledby={`${tabId}-${which}`} className={styles.card} key={which}>
        <div className={styles.mail}>
          <p className={styles.meta}>
            <span className={styles.from}>Northwind Labs People Team</span>
            <span className="muted">people@northwind-labs.example · 2 Dec 2026</span>
          </p>
          <p className={styles.subject}>Your offer from Northwind Labs</p>
          {c ? (
            <p className={`${styles.excerpt} ${which === "forged" ? styles.changed : ""}`}>{salaryLine(c)}</p>
          ) : (
            <Skeleton height={40} />
          )}
        </div>

        <ul className={styles.checks}>
          <li>
            <span>DKIM signature from northwind-labs.example</span>
            {c ? <Status tone={c.analysis.verification.status === "pass" ? "pass" : "fail"}>{c.analysis.verification.status === "pass" ? "Valid" : "Invalid"}</Status> : <Skeleton width={64} height={22} />}
          </li>
          <li>
            <span>Witnessed by Arq before the key fell</span>
            {!data ? (
              <Skeleton width={120} height={22} />
            ) : which === "forged" ? (
              <Status tone="fail">Never</Status>
            ) : data.witness === undefined ? (
              <Status tone="pending">Checking chain</Status>
            ) : witnessed ? (
              <Status tone="sealed">{formatDate(Number(data.witness!.timestamp) * 1000)}</Status>
            ) : (
              <Status tone="neutral">Not witnessed here</Status>
            )}
          </li>
        </ul>

        {which === "forged" ? (
          <p className={`${styles.verdict} ${styles.fake}`}>
            Rejected: the signature checks out, but nobody witnessed it before the key fell.
          </p>
        ) : witnessed ? (
          <p className={`${styles.verdict} ${styles.real}`}>
            Authentic: it existed, signed by Northwind, before anyone could forge their key.
          </p>
        ) : (
          <p className={`${styles.verdict} ${styles.pending}`}>
            {data?.witness === undefined
              ? "Looking for this email's witness on QoreChain…"
              : "No witness on this network yet, so Arq can't vouch for this copy."}
          </p>
        )}
      </div>
      {!compact && (
        <figcaption className={styles.caption}>
          Computed live in your browser: real DKIM verification of both emails, and a lookup on QoreChain.
        </figcaption>
      )}
    </figure>
  );
}
