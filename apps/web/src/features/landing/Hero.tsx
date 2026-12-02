import { ArrowRight, ChevronDown, Fingerprint, LockKeyhole, ServerOff } from "lucide-react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { config } from "../../lib/config";
import { LinkButton } from "../../ui";
import { NetworkStatus } from "../network/NetworkStatus";
import { LatticeField } from "./LatticeField";
import { SealStory } from "./SealStory";
import styles from "./Hero.module.css";

const HEADLINE = ["Keep", "your", "emails", "provable", "after", "RSA", "falls."];

const BUILT_ON = [
  "QoreChain",
  "QoreX wallet",
  "QoreSign",
  "QoreSeal",
  "ML-DSA-87 · FIPS 204",
  "ML-KEM-1024 · FIPS 203",
  "pqcVerify precompile",
  "DKIM · RFC 6376",
];

/** Entrance delay for a staggered element. */
const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function Hero() {
  return (
    <section id="hero" className={`${styles.hero} scheme-dark grain`} aria-labelledby="hero-title">
      <LatticeField className={styles.lattice} />
      <div className={styles.glow} aria-hidden />
      <div className={styles.inner}>
        <div className={styles.copy}>
          <Link to="/#live" className={`${styles.announce} ${styles.enter}`} style={d(0)}>
            <NetworkStatus variant="plain" />
            <span className={styles.announceText}>Live on QoreChain</span>
            <ArrowRight size={14} aria-hidden />
          </Link>
          <h1 id="hero-title" className={styles.headline}>
            {HEADLINE.map((w, i) => (
              <span key={i} className={styles.word} style={d(80 + i * 70)}>
                {w === "provable" ? <em>{w}</em> : w}{" "}
              </span>
            ))}
          </h1>
          <p className={`${styles.lede} ${styles.enter}`} style={d(620)}>
            Arq witnesses an email's signature with a post-quantum key on QoreChain. When quantum computers can forge any domain's
            signature, from any year, yours will still check out.
          </p>
          <div className={`${styles.ctas} ${styles.enter}`} style={d(740)}>
            <LinkButton to="/app/witness" size="lg" variant="seal" iconRight={<ArrowRight size={18} aria-hidden />}>
              Witness an email
            </LinkButton>
            <LinkButton to="/verify" size="lg" variant="glass">
              Check an email
            </LinkButton>
          </div>
          <ul className={`${styles.trust} ${styles.enter}`} style={d(860)}>
            <li>
              <Fingerprint size={15} aria-hidden /> ML-DSA-87 signatures
            </li>
            <li>
              <LockKeyhole size={15} aria-hidden /> ML-KEM-1024 sealing
            </li>
            <li>
              <ServerOff size={15} aria-hidden /> No server, ever
            </li>
          </ul>
          <p className={`${styles.note} ${styles.enter}`} style={d(940)}>
            Free on the {config.networkLabel}. Checking an email needs no wallet.
          </p>
        </div>
        <div className={`${styles.story} ${styles.enterStory}`}>
          <SealStory />
        </div>
      </div>

      <div className={styles.marquee} aria-label="Built on">
        <div className={styles.track}>
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1 || undefined}>
              {BUILT_ON.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      <a href="#problem" className={styles.cue} aria-label="Scroll to the problem">
        <ChevronDown size={18} aria-hidden />
      </a>
    </section>
  );
}
