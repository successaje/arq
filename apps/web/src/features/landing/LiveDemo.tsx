import { ArrowRight, Check } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { LinkButton, Reveal, Skeleton } from "../../ui";
import styles from "./LiveDemo.module.css";

// The demo verifies DKIM for real (postal-mime, RSA/Ed25519): load it as its section approaches.
const ForgeryDemo = lazy(() => import("../demo/ForgeryDemo").then((m) => ({ default: m.ForgeryDemo })));

function useNear<T extends Element>(margin = "600px") {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return setNear(true);
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && (setNear(true), io.disconnect()), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, near] as const;
}

function DemoPlaceholder() {
  return (
    <div className={styles.placeholder} aria-hidden>
      <Skeleton height={36} width={300} />
      <Skeleton height={220} />
    </div>
  );
}

export function LiveDemo() {
  const [ref, near] = useNear<HTMLDivElement>();
  return (
    <section id="demo" className={styles.section} aria-labelledby="demo-title">
      <div className={styles.inner}>
        <Reveal className={styles.copy}>
          <p className="eyebrow">Live demo</p>
          <h2 id="demo-title" className={styles.title}>
            Catch a forgery yourself.
          </h2>
          <p className={styles.lede}>
            Both emails carry a valid DKIM signature from northwind-labs.example. One is the original. The other was signed later with the
            same key, standing in for the day a quantum computer recovers it.
          </p>
          <ul className={styles.list}>
            <li>
              <Check size={15} aria-hidden /> Real DKIM verification, in your browser
            </li>
            <li>
              <Check size={15} aria-hidden /> The witness fingerprint, re-derived from the email
            </li>
            <li>
              <Check size={15} aria-hidden /> A live lookup on the QoreChain registry
            </li>
          </ul>
          <LinkButton to="/verify" variant="secondary" iconRight={<ArrowRight size={16} aria-hidden />}>
            Try it in the checker
          </LinkButton>
        </Reveal>
        <div ref={ref} className={styles.demo}>
          <Reveal delay={120}>
            {near ? (
              <Suspense fallback={<DemoPlaceholder />}>
                <ForgeryDemo />
              </Suspense>
            ) : (
              <DemoPlaceholder />
            )}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
