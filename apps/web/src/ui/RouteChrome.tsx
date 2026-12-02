import { useEffect, useRef } from "react";
import { useLocation, useNavigation } from "react-router-dom";
import styles from "./RouteChrome.module.css";

/** A thin top bar while a route's code or data is loading. */
export function NavigationProgress() {
  const nav = useNavigation();
  return <div className={styles.bar} data-active={nav.state !== "idle"} aria-hidden />;
}

/**
 * On client-side navigation, move focus to the main region and scroll to the top,
 * so keyboard and screen-reader users land on the new page, not the old link.
 */
export function useRouteFocus(mainId: string) {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    const main = document.getElementById(mainId);
    main?.focus({ preventScroll: true });
  }, [pathname, mainId]);
}
