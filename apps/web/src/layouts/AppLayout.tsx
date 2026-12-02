import { Archive, FilePlus2, FolderOpen, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { NetworkStatus } from "../features/network/NetworkStatus";
import { VaultProvider } from "../features/vault/VaultProvider";
import { ConnectButton } from "../features/wallet/ConnectButton";
import { Logo, NavigationProgress, ThemeToggle, useRouteFocus } from "../ui";
import styles from "./AppLayout.module.css";

const NAV: { to: string; label: string; short?: string; icon: ReactNode; end?: boolean }[] = [
  { to: "/app", label: "Vault", icon: <Archive size={17} aria-hidden />, end: true },
  { to: "/app/witness", label: "Witness", icon: <FilePlus2 size={17} aria-hidden /> },
  { to: "/app/open", label: "Open a copy", short: "Open", icon: <FolderOpen size={17} aria-hidden /> },
  { to: "/app/settings", label: "Settings", icon: <Settings size={17} aria-hidden /> },
];

function Shell() {
  useRouteFocus("app-main");
  const { pathname } = useLocation();
  return (
    <div className={styles.shell}>
      <NavigationProgress />
      <a href="#app-main" className={styles.skip}>
        Skip to content
      </a>
      <div className={styles.backdrop} aria-hidden />
      <header className={styles.topbar}>
        <div className={styles.bar}>
          <Link to="/" className={styles.brand} aria-label="Arq home">
            <Logo size={24} />
          </Link>
          <nav className={styles.nav} aria-label="App">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? styles.active : undefined)}>
                {n.icon}
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className={styles.right}>
            <span className={styles.network}>
              <NetworkStatus />
            </span>
            <ThemeToggle />
            <ConnectButton />
          </div>
        </div>
      </header>
      <main id="app-main" className={styles.main} tabIndex={-1}>
        <div key={pathname} className={styles.page}>
          <Outlet />
        </div>
      </main>
      <nav className={styles.tabbar} aria-label="App">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? styles.tabActive : undefined)}>
            <span className={styles.tabIcon}>{n.icon}</span>
            <span>{n.short ?? n.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** The signed-in product: vault context, desktop top bar, phone tab bar. The wallet lives in RootLayout. */
export function AppLayout() {
  return (
    <VaultProvider>
      <Shell />
    </VaultProvider>
  );
}
