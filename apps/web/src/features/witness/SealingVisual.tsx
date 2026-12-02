import { STAGES, type Stage } from "./useWitnessFlow";
import { WaxSeal } from "../../ui";
import styles from "./SealingVisual.module.css";

const CAPTION: Record<Stage, string> = {
  seal: "Sealing your private copy",
  preparing: "Preparing the statement",
  signing: "Waiting for QoreX",
  checking: "Checking both signatures",
  submitting: "Waiting for QoreX",
  confirming: "pqcVerify is checking it on chain",
};

/**
 * What is happening to the email while it is witnessed: the seal hovers over
 * the letter while QoreX signs, and presses down once QoreChain is verifying.
 * The ring shows how far through the six stages we are.
 */
export function SealingVisual({ stage, failed, subject }: { stage: Stage; failed: boolean; subject: string }) {
  const i = STAGES.indexOf(stage);
  const progress = (i + (failed ? 0 : 0.5)) / STAGES.length;
  const C = 2 * Math.PI * 58;
  return (
    <figure className={styles.visual} data-stage={stage} data-failed={failed} aria-hidden>
      <div className={styles.stage}>
        <div className={styles.letter}>
          <span className={styles.from}>Witnessing</span>
          <span className={styles.subject}>{subject}</span>
          <span className={styles.line} />
          <span className={styles.line} />
          <span className={`${styles.line} ${styles.short}`} />
        </div>
        <div className={styles.sealWrap}>
          <svg className={styles.ring} viewBox="0 0 132 132">
            <circle cx="66" cy="66" r="58" className={styles.track} />
            <circle cx="66" cy="66" r="58" className={styles.arc} strokeDasharray={C} strokeDashoffset={C * (1 - progress)} />
          </svg>
          <span className={styles.seal}>
            <WaxSeal size={96} />
          </span>
        </div>
      </div>
      <figcaption className={styles.caption}>{failed ? "Stopped. Nothing was recorded." : CAPTION[stage]}</figcaption>
    </figure>
  );
}
