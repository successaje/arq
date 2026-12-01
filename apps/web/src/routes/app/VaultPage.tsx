import { Archive, FilePlus2 } from "lucide-react";
import { RequireReady } from "../../features/onboarding/Setup";
import { EmptyState, LinkButton } from "../../ui";
import styles from "./VaultPage.module.css";

export function VaultPage() {
  return (
    <RequireReady intro="Three quick steps, then you can witness your first email.">
      <div className={`${styles.page} page-enter`}>
        <header className={styles.head}>
          <h1 className="display">Your evidence</h1>
          <LinkButton to="/app/witness" iconLeft={<FilePlus2 size={16} aria-hidden />}>
            Witness an email
          </LinkButton>
        </header>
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
      </div>
    </RequireReady>
  );
}
