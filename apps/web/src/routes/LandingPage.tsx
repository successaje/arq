import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Developers } from "../features/landing/Developers";
import { Faq } from "../features/landing/Faq";
import { FinalCta } from "../features/landing/FinalCta";
import { Hero } from "../features/landing/Hero";
import { HowItWorks } from "../features/landing/HowItWorks";
import { LiveDemo } from "../features/landing/LiveDemo";
import { LiveStats } from "../features/landing/LiveStats";
import { Problem } from "../features/landing/Problem";
import { QdayTimeline } from "../features/landing/QdayTimeline";

/**
 * The story in order: the promise (hero), the problem, why now, how it works,
 * proof that it runs (demo, live numbers), how it's built, questions, and the ask.
 */
export function LandingPage() {
  useHashScroll();
  return (
    <>
      <Hero />
      <Problem />
      <QdayTimeline />
      <HowItWorks />
      <LiveDemo />
      <LiveStats />
      <Developers />
      <Faq />
      <FinalCta />
    </>
  );
}

/** Router links like /#how land on their section, from any page. */
function useHashScroll() {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
  }, [hash, key]);
}
