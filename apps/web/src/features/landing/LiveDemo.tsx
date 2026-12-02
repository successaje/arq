import { ArrowRight, Check } from "lucide-react";
import { ForgeryDemo } from "../demo/ForgeryDemo";
import { LinkButton, Reveal } from "../../ui";
import styles from "./LiveDemo.module.css";

export function LiveDemo() {
  return (
    <section id="demo" className={styles.section} aria-labelledby="demo-title">
      <div className={styles.inner}>
        <Reveal className={styles.copy}>
          <p className="eyebrow">Live demo</p>
          <h2 id="demo-title" className={styles.title}>
            Catch a forgery yourself.
          </h2>
          <p className={styles.lede}>
            Both emails carry a valid DKIM signature from northwind-labs.example. One is the original. The other was signed later with the
            same key, standing in for the day a quantum computer recovers it.
          </p>
          <ul className={styles.list}>
            <li>
              <Check size={15} aria-hidden /> Real DKIM verification, in your browser
            </li>
            <li>
              <Check size={15} aria-hidden /> The witness fingerprint, re-derived from the email
            </li>
            <li>
              <Check size={15} aria-hidden /> A live lookup on the QoreChain registry
            </li>
          </ul>
          <LinkButton to="/verify" variant="secondary" iconRight={<ArrowRight size={16} aria-hidden />}>
            Try it in the checker
          </LinkButton>
        </Reveal>
        <Reveal className={styles.demo} delay={120}>
          <ForgeryDemo />
        </Reveal>
      </div>
    </section>
  );
}
