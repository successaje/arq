import { ArrowRight, ChevronDown } from "lucide-react";
import { config, explorerAddress } from "../lib/config";
import { ForgeryDemo } from "../features/demo/ForgeryDemo";
import { LinkButton } from "../ui";
import styles from "./LandingPage.module.css";

const STEPS = [
  {
    title: "Drop the email",
    text: "Download the message as a .eml file and drop it in. Arq checks the sender's DKIM signature right in your browser.",
    tech: "RSA / Ed25519 DKIM · verified with WebCrypto",
  },
  {
    title: "Approve in QoreX",
    text: "Your wallet signs a short statement with your post-quantum key. QoreChain checks that signature on chain before it records anything.",
    tech: "ML-DSA-87 · pqcVerify precompile 0x…0a01",
  },
  {
    title: "Keep the proof",
    text: "Only a salted fingerprint goes on chain. The email itself is sealed to your vault, so nobody can harvest it now and read it later.",
    tech: "ML-KEM-1024 · QoreSeal",
  },
];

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
];

export function LandingPage() {
  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Post-quantum evidence for email</p>
          <h1 className={`${styles.headline} display`}>Keep your emails provable after RSA falls.</h1>
          <p className={styles.lede}>
            Arq witnesses an email's signature with a post-quantum key on QoreChain. When quantum computers can forge any
            domain's signature, from any year, yours will still check out.
          </p>
          <div className={styles.ctas}>
            <LinkButton to="/app/witness" size="lg" iconRight={<ArrowRight size={18} aria-hidden />}>
              Witness an email
            </LinkButton>
            <LinkButton to="/verify" size="lg" variant="secondary">
              Check an email
            </LinkButton>
          </div>
          <p className={styles.note}>Free on the QoreChain {config.networkLabel}. You'll need the QoreX wallet.</p>
        </div>
        <div className={styles.heroDemo}>
          <ForgeryDemo />
        </div>
      </section>

      <section className={styles.problem} aria-labelledby="problem-title">
        <h2 id="problem-title" className={`${styles.statement} display`}>
          Every email you receive is signed. None of those signatures are built to survive a quantum computer.
        </h2>
        <ol className={styles.facts}>
          <li>
            <span className={styles.factNum}>01</span>
            <p>
              <strong>Almost all email carries a DKIM signature</strong> from the sender's domain, usually RSA. It's how
              mail providers, investigators and newsrooms tell a real message from a fake one.
            </p>
          </li>
          <li>
            <span className={styles.factNum}>02</span>
            <p>
              <strong>A quantum computer that breaks RSA can sign any email as any domain</strong>, and date it whenever it
              likes. DKIM alone will no longer tell a forgery from the original.
            </p>
          </li>
          <li>
            <span className={styles.factNum}>03</span>
            <p>
              <strong>That breaks the past too.</strong> Offer letters, promises and complaints you already hold lose their
              proof value, unless something unforgeable recorded them first.
            </p>
          </li>
        </ol>
      </section>

      <section className={styles.how} id="how" aria-labelledby="how-title">
        <div className={styles.sectionHead}>
          <h2 id="how-title" className="display">
            How Arq works
          </h2>
          <p className="muted">Under a minute per email. Two approvals in your wallet.</p>
        </div>
        <ol className={styles.steps}>
          {STEPS.map((s, i) => (
            <li key={s.title} className={styles.step}>
              <span className={styles.stepNum}>{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <code className={styles.tech}>{s.tech}</code>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.check} aria-labelledby="check-title">
        <div className={styles.checkCopy}>
          <h2 id="check-title" className="display">
            Anyone can check. No account needed.
          </h2>
          <p>
            Send someone the email and a proof link. They pick the date they stopped trusting RSA, and Arq tells them
            whether your email was witnessed before then. Forgeries made after a key falls can't go back in time.
          </p>
          <LinkButton to="/verify" variant="secondary">
            Open the checker
          </LinkButton>
        </div>
        <div className={styles.timeline} aria-hidden>
          <div className={styles.track}>
            <span className={`${styles.mark} ${styles.markOk}`} style={{ left: "8%" }} />
            <span className={`${styles.mark} ${styles.markCut}`} style={{ left: "58%" }} />
            <span className={`${styles.mark} ${styles.markBad}`} style={{ left: "86%" }} />
          </div>
          <div className={styles.labels}>
            <span style={{ left: "8%" }}>
              <b>2026</b>
              Original witnessed
            </span>
            <span style={{ left: "58%" }}>
              <b>Your cutoff</b>
              RSA no longer trusted
            </span>
            <span style={{ left: "86%" }}>
              <b>2033</b>
              Forgery appears
            </span>
          </div>
        </div>
      </section>

      <section className={styles.where} aria-labelledby="where-title">
        <h2 id="where-title" className="display">
          What runs where
        </h2>
        <dl className={styles.whereList}>
          <div>
            <dt>In your browser</dt>
            <dd>DKIM verification, the salted fingerprint, ML-KEM-1024 sealing of your copy. Your vault key never leaves the device.</dd>
          </div>
          <div>
            <dt>On QoreChain</dt>
            <dd>
              The registry checks your ML-DSA-87 signature with the pqcVerify precompile and records the witness.
              {config.registry && (
                <>
                  {" "}
                  <a href={explorerAddress(config.registry)} target="_blank" rel="noreferrer">
                    View the contract
                  </a>
                  .
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>Nowhere</dt>
            <dd>Your email in readable form. Arq has no backend and no database, and the code is public.</dd>
          </div>
        </dl>
      </section>

      <section className={styles.faq} aria-labelledby="faq-title">
        <h2 id="faq-title" className="display">
          Questions
        </h2>
        <div className={styles.faqList}>
          {FAQ.map((f) => (
            <details key={f.q} className={styles.qa}>
              <summary>
                {f.q}
                <ChevronDown size={18} aria-hidden />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={styles.final}>
        <h2 className="display">Your inbox is evidence. Keep it that way.</h2>
        <LinkButton to="/app/witness" size="lg" iconRight={<ArrowRight size={18} aria-hidden />}>
          Witness an email
        </LinkButton>
      </section>
    </div>
  );
}
