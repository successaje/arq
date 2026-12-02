import { Archive, FilePlus2, FolderOpen, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { config } from "../lib/config";
import { shortAddress } from "../lib/format";
import { VaultProvider } from "../features/vault/VaultProvider";
import { useWallet, WalletProvider } from "../features/wallet/WalletProvider";
import { Logo, NavigationProgress, useRouteFocus } from "../ui";
import styles from "./AppLayout.module.css";

const NAV: { to: string; label: string; icon: ReactNode; end?: boolean }[] = [
  { to: "/app", label: "Vault", icon: <Archive size={18} aria-hidden />, end: true },
  { to: "/app/witness", label: "Witness", icon: <FilePlus2 size={18} aria-hidden /> },
  { to: "/app/open", label: "Open a copy", icon: <FolderOpen size={18} aria-hidden /> },
  { to: "/app/settings", label: "Settings", icon: <Settings size={18} aria-hidden /> },
];

function AccountChip() {
  const { status, account } = useWallet();
  if (status !== "connected" || !account) return null;
  return (
    <Link to="/app/settings" className={styles.account} title={account.native}>
      <span className={styles.dot} aria-hidden />
      <span className="mono">{shortAddress(account.native)}</span>
    </Link>
  );
}

function Shell() {
  useRouteFocus("app-main");
  return (
    <div className={styles.shell}>
      <NavigationProgress />
      <a href="#app-main" className={styles.skip}>
        Skip to content
      </a>
      <header className={styles.topbar}>
        <div className={styles.bar}>
          <Link to="/" className={styles.brand} aria-label="Arq home">
            <Logo size={24} />
          </Link>
          <nav className={styles.nav} aria-label="App">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? styles.active : undefined)}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <span className={styles.network}>{config.networkLabel}</span>
          <AccountChip />
        </div>
      </header>
      <main id="app-main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <nav className={styles.tabbar} aria-label="App">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? styles.tabActive : undefined)}>
            {n.icon}
            <span>{n.label === "Open a copy" ? "Open" : n.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** The signed-in product: wallet + vault context, desktop top bar, phone tab bar. */
export function AppLayout() {
  return (
    <WalletProvider>
      <VaultProvider>
        <Shell />
      </VaultProvider>
    </WalletProvider>
  );
}
