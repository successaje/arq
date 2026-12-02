import { ArrowUpRight, Github } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { config, explorerAddress, repoDoc } from "../../lib/config";
import { NetworkStatus } from "../../features/network/NetworkStatus";
import { CopyButton, Logo, ThemeSwitch } from "../../ui";
import styles from "./SiteFooter.module.css";

type Item = { label: string; to?: string; href?: string };

const COLUMNS: { title: string; items: Item[] }[] = [
  {
    title: "Product",
    items: [
      { label: "Witness an email", to: "/app/witness" },
      { label: "Check an email", to: "/verify" },
      { label: "Open a sealed copy", to: "/app/open" },
      { label: "Your vault", to: "/app" },
    ],
  },
  {
    title: "Learn",
    items: [
      { label: "How it works", to: "/#how" },
      { label: "Why now: Q-Day", to: "/#qday" },
      { label: "Questions", to: "/#faq" },
      { label: "Threat model", href: repoDoc("docs/THREAT_MODEL.md") },
    ],
  },
  {
    title: "Developers",
    items: [
      { label: "Source code", href: config.repoUrl },
      { label: "Architecture", href: repoDoc("docs/ARCHITECTURE.md") },
      { label: "Security audit notes", href: repoDoc("docs/AUDIT.md") },
      ...(config.registry ? [{ label: "Registry contract", href: explorerAddress(config.registry) }] : []),
    ],
  },
  {
    title: "QoreChain",
    items: [
      { label: "QoreX wallet", href: config.qorexUrl },
      { label: "Block explorer", href: config.explorer },
      { label: "QoreChain", href: config.qorechainUrl },
      { label: "Build Before Q-Day", href: config.hackathonUrl },
    ],
  },
];

function FooterLink({ item }: { item: Item }): ReactNode {
  if (item.to) return <Link to={item.to}>{item.label}</Link>;
  return (
    <a href={item.href} target="_blank" rel="noreferrer">
      {item.label}
      <ArrowUpRight size={12} aria-hidden className={styles.ext} />
    </a>
  );
}

/** Always night: the page ends the way the hero began. */
export function SiteFooter() {
  return (
    <footer className={`${styles.footer} scheme-dark grain`}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <Logo size={28} />
            <p className={styles.tagline}>Evidence that outlives RSA.</p>
            <p className={styles.blurb}>
              Arq witnesses signed email with post-quantum keys on QoreChain. No server, no account, and nothing readable stored anywhere.
            </p>
            <div className={styles.chain}>
              <NetworkStatus />
              {config.registry && (
                <span className={styles.registry}>
                  <span className="muted">Registry</span>
                  <a className="mono" href={explorerAddress(config.registry)} target="_blank" rel="noreferrer">
                    {config.registry.slice(0, 6)}…{config.registry.slice(-4)}
                  </a>
                  <CopyButton value={config.registry} label="Copy registry address" />
                </span>
              )}
            </div>
          </div>
          <nav className={styles.cols} aria-label="Footer">
            {COLUMNS.map((c) => (
              <div key={c.title} className={styles.col}>
                <h2>{c.title}</h2>
                <ul>
                  {c.items.map((it) => (
                    <li key={it.label}>
                      <FooterLink item={it} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className={styles.bottom}>
          <p>
            © 2026 Arq · MIT licence · Testnet software: don't rely on it as your only evidence yet.
          </p>
          <div className={styles.bottomRight}>
            <a href={config.repoUrl} target="_blank" rel="noreferrer" className={styles.gh} aria-label="Arq on GitHub">
              <Github size={16} aria-hidden />
            </a>
            <ThemeSwitch />
          </div>
        </div>
      </div>
      <div className={styles.wordmark} aria-hidden>
        <span>Arq</span>
      </div>
    </footer>
  );
}
