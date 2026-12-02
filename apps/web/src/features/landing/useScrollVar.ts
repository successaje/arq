import { type RefObject, useEffect } from "react";

type Mode = "through" | "pinned";

/**
 * Writes scroll progress (0 → 1) to a CSS custom property on the element, once
 * per frame at most and without re-rendering React.
 *  - "through": from the element entering the lower part of the screen to its
 *    end passing the middle (for text that lights up as you read).
 *  - "pinned": across a tall section whose child is position: sticky.
 * Returns nothing; style with `var(--p)`. `onStep` fires when floor(p * steps) changes.
 */
export function useScrollVar(
  ref: RefObject<HTMLElement | null>,
  mode: Mode,
  { name = "--p", steps, onStep }: { name?: string; steps?: number; onStep?: (step: number) => void } = {},
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let lastStep = -1;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p =
        mode === "pinned"
          ? clamp(-r.top / Math.max(1, r.height - vh))
          : clamp((vh * 0.88 - r.top) / Math.max(1, r.height + vh * 0.38));
      el.style.setProperty(name, p.toFixed(4));
      if (steps && onStep) {
        const s = Math.min(steps - 1, Math.floor(p * steps));
        if (s !== lastStep) {
          lastStep = s;
          onStep(s);
        }
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ref, mode, name, steps, onStep]);
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
