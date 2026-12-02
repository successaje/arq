import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import demo from "../../../../../deployments/demo-witness.json";
import { config, explorerAddress, explorerTx } from "../../lib/config";
import { usePulse } from "../../lib/pulse";
import { CopyButton, Reveal, Skeleton } from "../../ui";
import { CountUp } from "./CountUp";
import styles from "./LiveStats.module.css";

const SPECS = [
  { value: "4,627 B", label: "ML-DSA-87 signature, checked on chain" },
  { value: "2,592 B", label: "ML-DSA-87 public key, registered with proof of possession" },
  { value: "1,568 B", label: "ML-KEM-1024 key that seals your copy" },
  { value: "≈ 90k gas", label: "for one pqcVerify call" },
];

/** Numbers read live from diana. Nothing here is a mock-up. */
export function LiveStats() {
  const p = usePulse();
  const offline = p.status === "offline";
  return (
    <section id="live" className={`${styles.section} scheme-dark grain`} aria-labelledby="live-title">
      <div className={styles.inner}>
        <Reveal className={styles.head}>
          <p className="eyebrow">Live on QoreChain</p>
          <h2 id="live-title" className={styles.title}>
            Not a mock-up. <span>It's running.</span>
          </h2>
          <p className={styles.lede}>Read from the {config.networkLabel} by your browser, just now.</p>
        </Reveal>

        <div className={styles.stats}>
          <Stat label="Latest block" note={p.blockTime ? `≈ ${p.blockTime.toFixed(1)} s per block` : "QoreChain EVM"} offline={offline}>
            {p.block !== undefined && (
              <span className={styles.block} key={p.block.toString()}>
                #<CountUp value={Number(p.block)} duration={600} />
              </span>
            )}
          </Stat>
          <Stat label="Emails witnessed" note={p.accounts !== undefined ? `by ${p.accounts} account${p.accounts === 1 ? "" : "s"}` : "ML-DSA-87 signed"} offline={offline}>
            {p.witnesses !== undefined && <CountUp value={p.witnesses} />}
          </Stat>
          <Stat label="Vault keys published" note="ML-KEM-1024, bound by ML-DSA-87" offline={offline}>
            {p.vaultKeys !== undefined && <CountUp value={p.vaultKeys} />}
          </Stat>
          <Stat label="Servers" note="Everything else runs in your browser">
            0
          </Stat>
        </div>

        <Reveal className={styles.specs}>
          {SPECS.map((s) => (
            <div key={s.label}>
              <b>{s.value}</b>
              <span>{s.label}</span>
            </div>
          ))}
        </Reveal>

        {config.registry && (
          <Reveal className={styles.contract}>
            <div>
              <span className={styles.k}>ArqRegistry</span>
              <span className={styles.addr}>
                <span className="mono">{config.registry}</span>
                <CopyButton value={config.registry} label="Copy registry address" />
              </span>
            </div>
            <div className={styles.links}>
              <a href={explorerAddress(config.registry)} target="_blank" rel="noreferrer">
                Contract <ArrowUpRight size={14} aria-hidden />
              </a>
              <a href={explorerTx(demo.txHash)} target="_blank" rel="noreferrer">
                First witness <ArrowUpRight size={14} aria-hidden />
              </a>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}

function Stat({ label, note, children, offline }: { label: string; note: string; children?: ReactNode; offline?: boolean }) {
  return (
    <Reveal className={styles.stat}>
      <span className={styles.label}>{label}</span>
      <span className={`${styles.value} tabular`}>
        {children ?? (offline ? <span className={styles.na}>unavailable</span> : <Skeleton width={120} height={40} />)}
      </span>
      <span className={styles.note}>{note}</span>
    </Reveal>
  );
}
