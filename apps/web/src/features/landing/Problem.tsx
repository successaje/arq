import { Clock3, Mail, ShieldAlert } from "lucide-react";
import { type CSSProperties, useRef } from "react";
import { Reveal } from "../../ui";
import { useScrollVar } from "./useScrollVar";
import styles from "./Problem.module.css";

const STATEMENT =
  "Every email you receive is signed. None of those signatures are built to survive a quantum computer, and when they fall, they fall for every email ever sent.";

const FACTS = [
  {
    icon: Mail,
    title: "Email is signed by default",
    text: "Almost every message carries a DKIM signature from the sender's domain, usually RSA. It's how providers, investigators and newsrooms tell a real email from a fake.",
  },
  {
    icon: ShieldAlert,
    title: "Quantum breaks it, backwards in time",
    text: "A computer that breaks RSA can sign any email as any domain, dated whenever it likes. DKIM alone can no longer tell a forgery from the original.",
  },
  {
    icon: Clock3,
    title: "So the proof has to exist first",
    text: "Offer letters, promises, complaints: the ones you already hold lose their value unless something unforgeable recorded them before the key fell.",
  },
];

export function Problem() {
  const words = STATEMENT.split(" ");
  const ref = useRef<HTMLHeadingElement>(null);
  useScrollVar(ref, "through");
  return (
    <section id="problem" className={styles.section} aria-labelledby="problem-title">
      <div className={styles.inner}>
        <p className="eyebrow">The problem</p>
        <h2 id="problem-title" ref={ref} className={styles.statement} style={{ "--n": words.length } as CSSProperties}>
          {words.map((w, i) => (
            <span key={i} className={styles.w} style={{ "--i": i } as CSSProperties}>
              {w}{" "}
            </span>
          ))}
        </h2>
        <ol className={styles.facts}>
          {FACTS.map(({ icon: Icon, title, text }, i) => (
            <Reveal as="li" key={title} delay={i * 110} className={styles.fact}>
              <span className={styles.factTop}>
                <span className={styles.factIcon}>
                  <Icon size={18} aria-hidden />
                </span>
                <span className={styles.factNum}>0{i + 1}</span>
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
