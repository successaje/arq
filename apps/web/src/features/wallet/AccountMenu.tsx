import { Archive, ChevronDown, ExternalLink, LogOut } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { explorerAddress } from "../../lib/config";
import { shortAddress } from "../../lib/format";
import { CopyButton } from "../../ui";
import { NetworkStatus } from "../network/NetworkStatus";
import { Identicon } from "./Identicon";
import type { Account } from "./WalletProvider";
import styles from "./AccountMenu.module.css";

/** The connected account: a chip that opens addresses, links and disconnect. */
export function AccountMenu({ account, onDisconnect, compact }: { account: Account; onDisconnect: () => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className={styles.wrap}>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Account ${account.native}`}
        onClick={() => setOpen((o) => !o)}
      >
        <Identicon address={account.evm} size={24} />
        {!compact && <span className="mono">{shortAddress(account.native)}</span>}
        <ChevronDown size={15} aria-hidden className={styles.chev} />
      </button>
      <AnimatePresence>
        {open && (
          <m.div
            id={panelId}
            className={styles.panel}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.15 } }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className={styles.head}>
              <Identicon address={account.evm} size={40} />
              <div>
                <b>{account.name || "QoreX account"}</b>
                <NetworkStatus variant="plain" showBlock={false} />
              </div>
            </div>
            <dl className={styles.addrs}>
              <div>
                <dt>QoreChain</dt>
                <dd>
                  <span className="mono" title={account.native}>
                    {shortAddress(account.native)}
                  </span>
                  <CopyButton value={account.native} label="Copy qor1 address" />
                </dd>
              </div>
              <div>
                <dt>EVM</dt>
                <dd>
                  <span className="mono" title={account.evm}>
                    {shortAddress(account.evm)}
                  </span>
                  <CopyButton value={account.evm} label="Copy 0x address" />
                </dd>
              </div>
            </dl>
            <div className={styles.links}>
              <Link to="/app" onClick={() => setOpen(false)}>
                <Archive size={15} aria-hidden /> Your vault
              </Link>
              <a href={explorerAddress(account.evm)} target="_blank" rel="noreferrer">
                <ExternalLink size={15} aria-hidden /> View on explorer
              </a>
              <button
                type="button"
                className={styles.danger}
                onClick={() => {
                  setOpen(false);
                  onDisconnect();
                }}
              >
                <LogOut size={15} aria-hidden /> Disconnect
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
