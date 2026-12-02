import { Plus } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useId, useState } from "react";
import { repoDoc } from "../../lib/config";
import { Reveal } from "../../ui";
import styles from "./Faq.module.css";

const FAQ = [
  {
    q: "What exactly goes on chain?",
    a: "A salted fingerprint of the email's DKIM signature, a hash of the sender's public key, the time, and your account. Not the subject, not the sender, not the body. Without your vault or the salt you share, nobody can tell which email it is.",
  },
  {
    q: "Can Arq read my email?",
    a: "No. Arq has no server. The email is checked and sealed inside your browser, and the sealed copy only opens with keys you hold.",
  },
  {
    q: "What if I lose my laptop?",
    a: "Your proofs live on QoreChain. Restore your vault on a new device with the recovery code you saved, and every proof can be re-derived from the email itself.",
  },
  {
    q: "Is a witness legal proof?",
    a: "It is strong, independently checkable evidence that a specific signed email existed at a specific time. How much weight it carries is for a court or an investigator to decide. Arq makes sure that check is still possible after RSA falls.",
  },
  {
    q: "Why does this need a post-quantum chain?",
    a: "A witness is only worth something if the witness itself can't be forged later. On QoreChain your account signs with ML-DSA-87, and the chain verifies that signature before anything is recorded, so a quantum computer can't fake it.",
  },
  {
    q: "Which wallet do I need?",
    a: "QoreX, QoreChain's wallet, in your browser or on your phone. Checking an email needs no wallet at all.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();
  return (
    <section id="faq" className={styles.section} aria-labelledby="faq-title">
      <div className={styles.inner}>
        <Reveal className={styles.head}>
          <p className="eyebrow">Questions</p>
          <h2 id="faq-title" className={styles.title}>
            The short answers.
          </h2>
          <p className={styles.more}>
            The long ones are in the{" "}
            <a href={repoDoc("docs/THREAT_MODEL.md")} target="_blank" rel="noreferrer">
              threat model
            </a>
            .
          </p>
        </Reveal>
        <Reveal className={styles.list} delay={100}>
          {FAQ.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className={styles.item} data-open={isOpen}>
                <h3>
                  <button
                    type="button"
                    id={`${base}-q${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`${base}-a${i}`}
                    className={styles.q}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    {f.q}
                    <span className={styles.plus} aria-hidden>
                      <Plus size={16} />
                    </span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <m.div
                      id={`${base}-a${i}`}
                      role="region"
                      aria-labelledby={`${base}-q${i}`}
                      className={styles.a}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <p>{f.a}</p>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}
