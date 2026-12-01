import { LinkButton } from "../ui";
import styles from "./NotFoundPage.module.css";

export function NotFoundPage() {
  return (
    <section className={`${styles.page} page-enter`}>
      <p className={styles.code}>404</p>
      <h1 className="display">This page was never witnessed.</h1>
      <p className="muted">The link may be mistyped, or the page has moved.</p>
      <div className={styles.actions}>
        <LinkButton to="/">Go to the home page</LinkButton>
      </div>
    </section>
  );
}
