import type { ReactNode } from "react";
import type { FriendlyError } from "../lib/errors";
import { Callout } from "./Callout";
import styles from "./ErrorCallout.module.css";

/** Problems the user fixes inside QoreX: shown as a to-do, not as a failure. */
const SETUP: ReadonlySet<FriendlyError["code"]> = new Set(["wrong-network", "evm-account", "account-mismatch", "locked", "outdated"]);
export const isSetupError = (code: FriendlyError["code"]) => SETUP.has(code);

/** A FriendlyError, with its steps and, when we couldn't name it, the wallet's own words. */
export function ErrorCallout({ error, action, children }: { error: FriendlyError; action?: ReactNode; children?: ReactNode }) {
  const kind = error.code === "rejected" ? "info" : SETUP.has(error.code) ? "warn" : "error";
  return (
    <Callout kind={kind} title={error.title} action={action}>
      <p>{error.detail}</p>
      {error.steps && (
        <ol className={styles.steps}>
          {error.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      )}
      {error.raw && (
        <details className={styles.raw}>
          <summary>Details</summary>
          <code>{error.raw}</code>
        </details>
      )}
      {children}
    </Callout>
  );
}
