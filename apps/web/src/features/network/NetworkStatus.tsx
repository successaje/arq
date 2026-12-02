import { config } from "../../lib/config";
import { usePulse } from "../../lib/pulse";
import styles from "./NetworkStatus.module.css";

/** "● diana testnet · #11,137,780": live, ticking with each new block. */
export function NetworkStatus({ variant = "pill", showBlock = true }: { variant?: "pill" | "plain"; showBlock?: boolean }) {
  const pulse = usePulse();
  const live = pulse.status === "live";
  const label = pulse.status === "offline" ? "unreachable" : config.networkLabel;
  return (
    <span className={`${styles.status} ${styles[variant]}`} data-state={pulse.status} title={live ? `QoreChain ${config.networkLabel} is producing blocks` : undefined}>
      <span className={styles.dot} aria-hidden />
      <span>{label}</span>
      {showBlock && pulse.block !== undefined && (
        <>
          <span className={styles.sep} aria-hidden>
            ·
          </span>
          <span className={`${styles.block} tabular`} key={pulse.block.toString()} aria-label={`block ${pulse.block.toString()}`}>
            #{pulse.block.toLocaleString("en-US")}
          </span>
        </>
      )}
    </span>
  );
}
