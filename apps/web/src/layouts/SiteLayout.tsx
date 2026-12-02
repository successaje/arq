import { Outlet } from "react-router-dom";
import { NavigationProgress, useRouteFocus } from "../ui";
import { SiteFooter } from "./site/SiteFooter";
import { SiteHeader } from "./site/SiteHeader";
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
      <SiteHeader />
      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
