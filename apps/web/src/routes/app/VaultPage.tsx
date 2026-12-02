import { ArrowRight, ChevronRight, FilePlus2, Fingerprint, Lock, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RequireReady } from "../../features/onboarding/Setup";
import { useRecords } from "../../features/records/useRecords";
import { useWallet } from "../../features/wallet/WalletProvider";
import { formatDate, formatRelative } from "../../lib/format";
import { Callout, LinkButton, Reveal, Skeleton, WaxSeal } from "../../ui";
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

  const shared = records?.reduce((n, r) => n + r.sharedWith.length, 0) ?? 0;
  const latest = records?.reduce<number | undefined>((m, r) => (m === undefined || r.witnessedAt > m ? r.witnessedAt : m), undefined);

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className="eyebrow">Your vault</p>
          <h1 className={styles.title}>Your evidence</h1>
          <p className={styles.sub}>Every email here was witnessed under your ML-DSA-87 key. Its readable copy is sealed to you.</p>
        </div>
        <LinkButton to="/app/witness" variant="seal" iconLeft={<FilePlus2 size={16} aria-hidden />} className={styles.cta}>
          Witness an email
        </LinkButton>
      </header>

      <dl className={styles.stats}>
        <div>
          <dt>Witnessed</dt>
          <dd className="tabular">{records ? total : <Skeleton width={40} height={30} />}</dd>
        </div>
        <div>
          <dt>Sealed copies shared</dt>
          <dd className="tabular">{records ? shared : <Skeleton width={40} height={30} />}</dd>
        </div>
        <div>
          <dt>Latest witness</dt>
          <dd>{records ? (latest ? formatRelative(latest) : remote.length ? "On another device" : "None yet") : <Skeleton width={90} height={30} />}</dd>
        </div>
        <div className={styles.vaultStat}>
          <dt>Vault</dt>
          <dd>
            <Lock size={15} aria-hidden /> ML-KEM-1024
          </dd>
        </div>
      </dl>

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
        <Reveal className={styles.empty}>
          <div className={styles.emptyArt} aria-hidden>
            <span className={styles.emptyLetter} />
            <span className={styles.emptyLetter} />
            <span className={styles.emptySeal}>
              <WaxSeal size={72} />
            </span>
          </div>
          <h2>Nothing witnessed yet</h2>
          <p>Start with an email that may matter later: an offer, a promise, an agreement. It takes under a minute.</p>
          <LinkButton to="/app/witness" iconRight={<ArrowRight size={16} aria-hidden />}>
            Witness your first email
          </LinkButton>
        </Reveal>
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
                    <span className={styles.avatar} style={{ background: domainColour(r.domain) }} aria-hidden>
                      {r.domain.charAt(0).toUpperCase()}
                    </span>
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
                    <span className={styles.badge}>
                      <Fingerprint size={13} aria-hidden /> Witnessed
                    </span>
                    <span className={styles.when}>
                      <time dateTime={new Date(r.witnessedAt).toISOString()} title={formatDate(r.witnessedAt)}>
                        {formatRelative(r.witnessedAt)}
                      </time>
                      <span className="mono">#{Number(r.blockNumber).toLocaleString("en-US")}</span>
                    </span>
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
                      <span className={`${styles.avatar} ${styles.avatarRemote}`} aria-hidden>
                        <Fingerprint size={16} />
                      </span>
                      <div className={styles.main}>
                        <span className={`${styles.subject} mono`}>{`${w.commitment.slice(0, 14)}…${w.commitment.slice(-6)}`}</span>
                        <span className={styles.meta}>Details on another device · drop the email to restore them</span>
                      </div>
                      <span className={styles.when}>
                        <span className="mono">#{Number(w.blockNumber).toLocaleString("en-US")}</span>
                      </span>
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

/** A stable, quiet colour per sending domain for its monogram. */
function domainColour(domain: string): string {
  let h = 0;
  for (const c of domain) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 32% 34%)`;
}

export function VaultPage() {
  return (
    <RequireReady intro="Three quick steps, then you can witness your first email.">
      <List />
    </RequireReady>
  );
}
