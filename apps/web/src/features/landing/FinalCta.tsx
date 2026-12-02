import { ArrowRight } from "lucide-react";
import { LinkButton, Reveal, WaxSeal } from "../../ui";
import styles from "./FinalCta.module.css";

export function FinalCta() {
  return (
    <section className={`${styles.section} scheme-dark`} aria-labelledby="cta-title">
      <Reveal className={styles.inner}>
        <div className={styles.seal} aria-hidden>
          <span className={styles.halo} />
          <WaxSeal size={132} />
        </div>
        <h2 id="cta-title" className={styles.title}>
          Your inbox is evidence. <em>Keep it that way.</em>
        </h2>
        <p className={styles.lede}>Witness the emails that matter today, while their signatures still mean something.</p>
        <div className={styles.ctas}>
          <LinkButton to="/app/witness" size="lg" variant="seal" iconRight={<ArrowRight size={18} aria-hidden />}>
            Witness an email
          </LinkButton>
          <LinkButton to="/verify" size="lg" variant="glass">
            Check an email
          </LinkButton>
        </div>
      </Reveal>
    </section>
  );
}
