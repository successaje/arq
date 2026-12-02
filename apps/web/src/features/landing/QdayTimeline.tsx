import { AlertTriangle, Check, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { WaxSeal } from "../../ui";
import { useMedia } from "./useMedia";
import { useScrollVar } from "./useScrollVar";
import styles from "./QdayTimeline.module.css";

const STEPS = [
  {
    when: "2026",
    title: "You get the offer. Arq witnesses it.",
    text: "Northwind's mail server signs it with RSA. QoreChain records its salted fingerprint, under your ML-DSA-87 signature.",
  },
  {
    when: "Q-Day",
    title: "RSA falls.",
    text: "A quantum computer recovers RSA keys. Every DKIM signature ever made becomes forgeable, including mail from years ago.",
  },
  {
    when: "2033",
    title: "A dispute. A second copy appears.",
    text: "Lower salary, office five days a week. Its DKIM signature checks out, because the key is no longer a secret.",
  },
  {
    when: "Verdict",
    title: "Arq tells them apart.",
    text: "Only one copy was witnessed before the key fell. The other can't have been: it didn't exist yet.",
  },
];

/** Harvest now, forge later, told as a timeline you scroll through. */
export function QdayTimeline() {
  const pinned = useMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)");
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(pinned ? 0 : STEPS.length - 1);
  const onStep = useCallback((s: number) => setStep(s), []);
  useScrollVar(ref, "pinned", { steps: pinned ? STEPS.length : undefined, onStep: pinned ? onStep : undefined });
  const s = pinned ? step : STEPS.length - 1;

  return (
    <section id="qday" ref={ref} className={`${styles.section} ${pinned ? styles.pinned : ""} scheme-dark grain`} aria-labelledby="qday-title">
      <div className={styles.sticky}>
        <div className={styles.inner}>
          <div className={styles.copy}>
            <p className="eyebrow">Why now</p>
            <h2 id="qday-title" className={styles.title}>
              Harvest now, <em>forge later.</em>
            </h2>
            {pinned ? (
              <div className={styles.current} aria-live="polite">
                <span className={styles.when} key={`w${s}`}>
                  {STEPS[s]!.when}
                </span>
                <h3 key={`t${s}`}>{STEPS[s]!.title}</h3>
                <p key={`p${s}`}>{STEPS[s]!.text}</p>
              </div>
            ) : (
              <ol className={styles.list}>
                {STEPS.map((st) => (
                  <li key={st.when}>
                    <span className={styles.when}>{st.when}</span>
                    <h3>{st.title}</h3>
                    <p>{st.text}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className={styles.visual} data-step={s} aria-hidden>
            <div className={`${styles.letter} ${styles.original} scheme-light`}>
              <span className={styles.lHead}>
                <b>Northwind Labs</b> <span>2 Dec 2026</span>
              </span>
              <span className={styles.lLine}>
                Salary <mark>€84,000</mark> · fully remote
              </span>
              <span className={styles.lDkim}>
                {s >= 1 ? <AlertTriangle size={12} /> : <Check size={12} />} DKIM {s >= 1 ? "forgeable" : "valid"}
              </span>
              <span className={styles.lSeal}>
                <WaxSeal size={64} />
              </span>
              <span className={`${styles.badge} ${styles.ok}`}>
                <Check size={13} /> Authentic · witnessed 2026
              </span>
            </div>
            <div className={`${styles.letter} ${styles.forged} scheme-light`}>
              <span className={styles.lHead}>
                <b>Northwind Labs</b> <span>"2 Dec 2026"</span>
              </span>
              <span className={styles.lLine}>
                Salary <mark>€48,000</mark> · office 5 days
              </span>
              <span className={styles.lDkim}>
                <AlertTriangle size={12} /> DKIM valid
              </span>
              <span className={`${styles.badge} ${styles.bad}`}>
                <X size={13} /> Rejected · never witnessed
              </span>
            </div>
            <div className={styles.crack}>
              <svg viewBox="0 0 400 300" preserveAspectRatio="none">
                <path d="M0 120 L70 132 L104 98 L160 150 L212 118 L250 170 L318 140 L400 176" />
              </svg>
              <span>RSA-2048 broken</span>
            </div>
          </div>
        </div>

        <div className={styles.rail}>
          <div className={styles.track}>
            <span className={styles.fill} />
          </div>
          <ol className={styles.marks}>
            {STEPS.map((st, i) => (
              <li key={st.when} data-on={i <= s}>
                <span className={styles.dot} />
                {st.when}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
