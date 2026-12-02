import { ArrowUpRight, Github, Menu, X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { config } from "../../lib/config";
import { ConnectButton } from "../../features/wallet/ConnectButton";
import { LinkButton, Logo, ThemeToggle } from "../../ui";
import styles from "./SiteHeader.module.css";

const LINKS = [
  { to: "/#how", label: "How it works" },
  { to: "/#qday", label: "Why now" },
  { to: "/#demo", label: "Live demo" },
  { to: "/#developers", label: "Developers" },
];

/**
 * Over the landing page's night hero the header is transparent and dark; once
 * the hero scrolls away it becomes frosted glass in the page's own theme.
 */
export function SiteHeader() {
  const { pathname } = useLocation();
  const landing = pathname === "/";
  const [overHero, setOverHero] = useState(landing);
  const [overDark, setOverDark] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 8);
      const hero = document.getElementById("hero");
      setOverHero(landing && !!hero && y < hero.offsetHeight - 72);
      // Match whatever section is passing under the header (night sections included).
      const under = document.elementFromPoint(window.innerWidth / 2, 72);
      setOverDark(!!under?.closest(".scheme-dark"));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [landing]);

  useEffect(() => setMenu(false), [pathname]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu]);

  const dark = overHero && !menu;

  return (
    <header
      className={`${styles.header} ${landing ? styles.floating : ""} ${dark || (overDark && !menu) ? "scheme-dark" : ""}`}
      data-scrolled={scrolled || !landing || menu}
      data-over-hero={dark}
    >
      <div className={styles.bar}>
        <Link to="/" className={styles.brand} aria-label="Arq home">
          <Logo />
        </Link>
        <nav className={styles.nav} aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.to} to={l.to}>
              {l.label}
            </Link>
          ))}
          <NavLink to="/verify" className={({ isActive }) => (isActive ? styles.active : undefined)}>
            Checker
          </NavLink>
        </nav>
        <div className={styles.actions}>
          <a className={`${styles.icon} ${styles.hideSm}`} href={config.repoUrl} target="_blank" rel="noreferrer" aria-label="Source code on GitHub" title="Source code on GitHub">
            <Github size={17} aria-hidden />
          </a>
          <ThemeToggle className={styles.hideSm} />
          <span className={styles.hideXs}>
            <ConnectButton />
          </span>
          <LinkButton to="/app" size="sm" className={styles.launch} iconRight={<ArrowUpRight size={15} aria-hidden />}>
            Launch app
          </LinkButton>
          <button
            type="button"
            className={styles.burger}
            aria-expanded={menu}
            aria-controls="site-menu"
            aria-label={menu ? "Close menu" : "Open menu"}
            onClick={() => setMenu((v) => !v)}
          >
            {menu ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {menu && (
          <m.nav
            id="site-menu"
            className={styles.sheet}
            aria-label="Menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
          >
            {[...LINKS, { to: "/verify", label: "Check an email" }].map((l, i) => (
              <m.span key={l.to} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i }}>
                <Link to={l.to} onClick={() => setMenu(false)}>
                  {l.label}
                </Link>
              </m.span>
            ))}
            <div className={styles.sheetRow}>
              <ConnectButton />
              <ThemeToggle />
              <a className={styles.icon} href={config.repoUrl} target="_blank" rel="noreferrer" aria-label="Source code on GitHub">
                <Github size={17} aria-hidden />
              </a>
            </div>
          </m.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
