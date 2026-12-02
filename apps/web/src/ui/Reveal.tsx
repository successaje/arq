import { type CSSProperties, type ElementType, type ReactNode, useEffect, useRef, useState } from "react";
import styles from "./Reveal.module.css";

/**
 * Fades and lifts content in the first time it scrolls into view. CSS does the
 * animating; content is visible by default if IntersectionObserver is missing,
 * and reduced-motion users get a plain fade.
 */
export function Reveal({
  children,
  as: Tag = "div",
  delay = 0,
  className,
  style,
  ...rest
}: {
  children: ReactNode;
  as?: ElementType;
  delay?: number;
  className?: string;
  style?: CSSProperties;
  id?: string;
  "aria-labelledby"?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"idle" | "out" | "in">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // Already on screen at mount (e.g. a short page): show it without a jump.
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.92 && r.bottom > 0) {
      setState("out");
      requestAnimationFrame(() => requestAnimationFrame(() => setState("in")));
      return;
    }
    setState("out");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setState("in");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={[styles.reveal, className].filter(Boolean).join(" ")}
      data-reveal={state}
      style={{ ...style, "--reveal-delay": `${delay}ms` } as CSSProperties}
      {...rest}
    >
      {children}
    </Tag>
  );
}
