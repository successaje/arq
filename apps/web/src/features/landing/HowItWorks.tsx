import { ArrowRight, Check, FileText, Lock, MousePointer2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Reveal } from "../../ui";
import styles from "./HowItWorks.module.css";

export function HowItWorks() {
  return (
    <section id="how" className={styles.section} aria-labelledby="how-title">
      <div className={styles.inner}>
        <Reveal className={styles.head}>
          <p className="eyebrow">How it works</p>
          <h2 id="how-title" className={styles.title}>
            Under a minute per email. <span>Two taps in your wallet.</span>
          </h2>
        </Reveal>

        <div className={styles.grid}>
          <Reveal as="article" className={styles.card} delay={0}>
            <div className={styles.art} aria-hidden>
              <div className={styles.drop}>
                <span className={styles.file}>
                  <FileText size={16} /> offer.eml
                </span>
              </div>
              <ul className={styles.checks}>
                <li style={{ animationDelay: "0ms" }}>
                  <Check size={12} /> From northwind-labs.example
                </li>
                <li style={{ animationDelay: "200ms" }}>
                  <Check size={12} /> DKIM rsa-sha256 verified
                </li>
                <li style={{ animationDelay: "400ms" }}>
                  <Check size={12} /> Body hash matches
                </li>
              </ul>
            </div>
            <span className={styles.num}>01</span>
            <h3>Drop the email</h3>
            <p>Save the message as a .eml file and drop it in. Arq checks the sender's DKIM signature right in your browser.</p>
            <code className={styles.tech}>RSA / Ed25519 DKIM · WebCrypto</code>
          </Reveal>

          <Reveal as="article" className={styles.card} delay={120}>
            <div className={styles.art} aria-hidden>
              <div className={`${styles.popup} scheme-dark`}>
                <span className={styles.popHead}>
                  <span className={styles.qx}>Q</span> Arq asks you to sign
                </span>
                <code className={styles.popStmt}>arq-v1|commitment=0x2aa2…59b3|nonce=0</code>
                <span className={styles.popBtns}>
                  <span>Reject</span>
                  <span className={styles.sign}>Sign</span>
                </span>
                <span className={styles.signed}>
                  <Check size={12} /> ML-DSA-87 · 4,627 bytes
                </span>
                <MousePointer2 className={styles.cursor} size={18} />
              </div>
            </div>
            <span className={styles.num}>02</span>
            <h3>Approve in QoreX</h3>
            <p>Your wallet signs a short statement with your post-quantum key. QoreChain checks it on chain before anything is recorded.</p>
            <code className={styles.tech}>ML-DSA-87 · pqcVerify 0x…0a01</code>
          </Reveal>

          <Reveal as="article" className={styles.card} delay={240}>
            <div className={styles.art} aria-hidden>
              <div className={styles.chain}>
                <span className={styles.block}>#11,123,830</span>
                <span className={styles.block}>#11,123,831</span>
                <span className={`${styles.block} ${styles.mine}`}>
                  #11,123,832 <small>0x2aa2…59b3</small>
                </span>
              </div>
              <span className={styles.envelope}>
                <Lock size={14} /> sealed copy · ML-KEM-1024
              </span>
            </div>
            <span className={styles.num}>03</span>
            <h3>Keep the proof</h3>
            <p>Only a salted fingerprint goes on chain. The email is sealed to your vault, so nobody can harvest it now and read it later.</p>
            <code className={styles.tech}>keccak256 commitment · QoreSeal</code>
          </Reveal>

          <Reveal as="article" className={`${styles.card} ${styles.wide}`} delay={120}>
            <div className={styles.wideCopy}>
              <span className={styles.num}>04</span>
              <h3>Anyone can check. No account needed.</h3>
              <p>
                Send the email and a proof link. The other side picks the date they stopped trusting RSA, and Arq tells them whether your
                email was witnessed before then. A forgery made after the key fell can't travel back in time.
              </p>
              <Link to="/verify" className={styles.more}>
                Open the checker <ArrowRight size={15} aria-hidden />
              </Link>
            </div>
            <div className={styles.cutoff} aria-hidden>
              <div className={styles.axis}>
                <span className={`${styles.pt} ${styles.ptOk}`} style={{ left: "12%" }}>
                  <i />
                  <b>Original</b>2026
                </span>
                <span className={styles.handle}>
                  <i />
                  <b>Your cutoff</b>
                </span>
                <span className={`${styles.pt} ${styles.ptBad}`} style={{ left: "86%" }}>
                  <i />
                  <b>Forgery</b>2033
                </span>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
