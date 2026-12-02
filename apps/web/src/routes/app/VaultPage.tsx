import { Archive, ChevronRight, FilePlus2, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RequireReady } from "../../features/onboarding/Setup";
import { useRecords } from "../../features/records/useRecords";
import { useWallet } from "../../features/wallet/WalletProvider";
import { formatDate, formatRelative } from "../../lib/format";
import { Callout, EmptyState, LinkButton, Skeleton } from "../../ui";
import styles from "./VaultPage.module.css";

function List() {
  const { account } = useWallet();
  const { records, remote, chainError, refresh } = useRecords(account?.evm);
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!records || !needle) return records;
    return records.filter((r) => [r.subject, r.fromName, r.fromAddress, r.domain].some((v) => v?.toLowerCase().includes(needle)));
  }, [records, q]);

  const total = (records?.length ?? 0) + remote.length;

  return (
    <div className={`${styles.page} page-enter`}>
      <header className={styles.head}>
        <div>
          <h1 className="display">Your evidence</h1>
          {records && total > 0 && (
            <p className="muted">
              {total} witnessed {total === 1 ? "email" : "emails"}
            </p>
          )}
        </div>
        <LinkButton to="/app/witness" iconLeft={<FilePlus2 size={16} aria-hidden />}>
          Witness an email
        </LinkButton>
      </header>

      {chainError && (
        <Callout kind="warn" title="Couldn't reach QoreChain" action={<button className={styles.textBtn} onClick={() => void refresh()}>Try again</button>}>
          Showing what's saved on this device. Witnesses made on other devices will appear once the network answers.
        </Callout>
      )}

      {!records ? (
        <ul className={styles.list} aria-busy="true" aria-label="Loading your evidence">
          {[0, 1, 2].map((i) => (
            <li key={i} className={styles.skeletonRow}>
              <Skeleton width="55%" height={18} />
              <Skeleton width="30%" height={12} />
            </li>
          ))}
        </ul>
      ) : total === 0 ? (
        <EmptyState
          icon={<Archive size={22} aria-hidden />}
          title="Nothing witnessed yet"
          action={
            <LinkButton to="/app/witness" variant="secondary">
              Witness your first email
            </LinkButton>
          }
        >
          Start with an email that may matter later: an offer, a promise, an agreement. It takes under a minute.
        </EmptyState>
      ) : (
        <>
          {records.length > 4 && (
            <label className={styles.search}>
              <Search size={16} aria-hidden />
              <span className="visually-hidden">Search your evidence</span>
              <input type="search" placeholder="Search by subject or sender" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
          )}
          {shown && shown.length > 0 && (
            <ul className={styles.list}>
              {shown.map((r) => (
                <li key={r.commitment}>
                  <Link to={`/app/r/${r.commitment}`} className={styles.row}>
                    <div className={styles.main}>
                      <span className={styles.subject}>{r.subject}</span>
                      <span className={styles.meta}>
                        {r.fromName ?? r.fromAddress ?? r.domain}
                        <span aria-hidden> · </span>
                        signed by {r.domain}
                        {r.sharedWith.length > 0 && (
                          <span className={styles.shared} title={`Sealed copy shared with ${r.sharedWith.length}`}>
                            <Users size={12} aria-hidden /> {r.sharedWith.length}
                          </span>
                        )}
                      </span>
                    </div>
                    <time className={styles.when} dateTime={new Date(r.witnessedAt).toISOString()} title={formatDate(r.witnessedAt)}>
                      {formatRelative(r.witnessedAt)}
                    </time>
                    <ChevronRight size={18} className={styles.chev} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {shown && shown.length === 0 && q && <p className="muted">No evidence matches "{q}".</p>}
          {remote.length > 0 && (
            <section className={styles.remote} aria-labelledby="remote-title">
              <h2 id="remote-title">Witnessed on another device</h2>
              <p className="muted">
                Your account witnessed these from another device or the command line, so their details aren't on this one. Drop the email on the Witness page, or open
                its sealed copy, to restore them here.
              </p>
              <ul className={styles.list}>
                {remote.map((w) => (
                  <li key={w.commitment}>
                    <Link to={`/app/r/${w.commitment}`} className={styles.row}>
                      <div className={styles.main}>
                        <span className={`${styles.subject} mono`}>{`${w.commitment.slice(0, 14)}…${w.commitment.slice(-6)}`}</span>
                        <span className={styles.meta}>Block {w.blockNumber.toString()}</span>
                      </div>
                      <ChevronRight size={18} className={styles.chev} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function VaultPage() {
  return (
    <RequireReady intro="Three quick steps, then you can witness your first email.">
      <List />
    </RequireReady>
  );
}
