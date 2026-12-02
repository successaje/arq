import { Github } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { config } from "../lib/config";
import { LinkButton, Logo, NavigationProgress, useRouteFocus } from "../ui";
import styles from "./SiteLayout.module.css";

/** Public pages: the product story and the verifier. No wallet required anywhere here. */
export function SiteLayout() {
  useRouteFocus("main");
  return (
    <div className={styles.shell}>
      <NavigationProgress />
      <a href="#main" className={styles.skip}>
        Skip to content
      </a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link to="/" className={styles.brand} aria-label="Arq home">
            <Logo />
          </Link>
          <nav className={styles.nav} aria-label="Main">
            <NavLink to="/verify" className={({ isActive }) => (isActive ? styles.active : undefined)}>
              Check an email
            </NavLink>
            <a href={config.repoUrl} target="_blank" rel="noreferrer" className={styles.hideSm}>
              Source
            </a>
          </nav>
          <LinkButton to="/app" size="sm">
            Open Arq
          </LinkButton>
        </div>
      </header>
      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <Logo size={22} />
            <p className="muted">Evidence that outlives RSA.</p>
          </div>
          <div className={styles.footerLinks}>
            <Link to="/app">Open Arq</Link>
            <Link to="/verify">Check an email</Link>
            <a href={config.repoUrl} target="_blank" rel="noreferrer">
              <Github size={14} aria-hidden /> GitHub
            </a>
          </div>
          <p className={styles.fine}>
            Runs on the QoreChain {config.networkLabel}. Built for Build Before Q-Day. Arq has no server: your email never leaves
            your browser unencrypted.
          </p>
        </div>
      </footer>
    </div>
  );
}
