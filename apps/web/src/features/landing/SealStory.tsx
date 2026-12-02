import { AlertTriangle, Check, Clock, Pause, Play, ShieldCheck, X } from "lucide-react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import demo from "../../../../../deployments/demo-witness.json";
import { explorerTx } from "../../lib/config";
import { rpc } from "../../lib/rpc";
import { LogoMark, WaxSeal } from "../../ui";
import styles from "./SealStory.module.css";

/**
 * The hero's story, told with the real demo witness on diana: an offer email
 * arrives, QoreX signs its fingerprint with ML-DSA-87, QoreChain records it,
 * then it is 2033, RSA has fallen, and a forged copy shows up and is caught.
 */

const STAGES = [
  { key: "received", label: "Received", ms: 3600 },
  { key: "signed", label: "Signed", ms: 4200 },
  { key: "witnessed", label: "Witnessed", ms: 4000 },
  { key: "qday", label: "Q-Day", ms: 3400 },
  { key: "caught", label: "Forgery caught", ms: 6400 },
] as const;

const BLOCK = Number(demo.blockNumber).toLocaleString("en-US");
const SIG_BYTES = demo.mldsaSignatureBytes;
const short = (h: string, a = 6, b = 4) => `${h.slice(0, a)}…${h.slice(-b)}`;
const ease = [0.16, 1, 0.3, 1] as const;

export function SealStory() {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const elapsed = useRef(0);
  const sig = useSignatureHex();

  // Reduced motion: no autoplay; people step through it themselves.
  useEffect(() => {
    if (reduce) setUserPaused(true);
  }, [reduce]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(!!e?.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const paused = userPaused || hover || !onScreen;

  // One clock drives the progress bar and the stage changes.
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsed.current += now - last;
      last = now;
      const total = STAGES[stage]!.ms;
      if (fill.current) fill.current.style.transform = `scaleX(${Math.min(1, elapsed.current / total)})`;
      if (elapsed.current >= total) {
        elapsed.current = 0;
        setStage((s) => (s + 1) % STAGES.length);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, stage]);

  const go = (i: number) => {
    elapsed.current = 0;
    if (fill.current) fill.current.style.transform = "scaleX(0)";
    setStage(i);
  };

  const year = stage >= 3 ? 2033 : 2026;
  const sealed = stage >= 2;
  const broken = stage >= 3;

  return (
    <div
      ref={root}
      className={styles.story}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <div className={styles.top}>
        <span className={styles.title}>
          <ShieldCheck size={15} aria-hidden /> Evidence timeline
        </span>
        <span className={`${styles.year} ${broken ? styles.yearFuture : ""}`} aria-live="polite">
          <Clock size={13} aria-hidden />
          <AnimatePresence mode="popLayout" initial={false}>
            <m.span
              key={year}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.45, ease }}
              className="tabular"
            >
              {year}
            </m.span>
          </AnimatePresence>
        </span>
      </div>

      <div className={styles.stage} aria-live="polite">
        <span className="visually-hidden">{describe(stage)}</span>

        {/* The original, on paper. */}
        <m.article
          className={`${styles.mail} scheme-light`}
          animate={stage === 4 ? { scale: 0.92, y: -26, opacity: 0.6 } : { scale: 1, y: 0, opacity: 1 }}
          transition={{ duration: 0.7, ease }}
          aria-hidden
        >
          <MailHead />
          <p className={styles.body}>
            Your base salary is <mark className={styles.keep}>€84,000</mark> a year, and the role is <mark className={styles.keep}>fully remote</mark>.
          </p>
          <div className={`${styles.dkim} ${broken ? styles.dkimBroken : ""}`}>
            {broken ? <AlertTriangle size={13} aria-hidden /> : <Check size={13} aria-hidden />}
            <span>
              DKIM <b>rsa-sha256</b> · d=northwind-labs.example
            </span>
            <span className={styles.dkimState}>{broken ? "key broken" : "valid"}</span>
          </div>
          <AnimatePresence>
            {sealed && (
              <m.div
                key="seal"
                className={styles.seal}
                initial={reduce ? { opacity: 0 } : { scale: 2.4, rotate: -40, opacity: 0, y: -30 }}
                animate={{ scale: 1, rotate: -12, opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.3 } }}
                transition={{ type: "spring", stiffness: 260, damping: 17, mass: 0.9 }}
              >
                <WaxSeal size={86} />
                {!reduce && <span className={styles.ripple} />}
              </m.div>
            )}
          </AnimatePresence>
          {stage === 4 && (
            <m.span className={styles.witnessedTag} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
              <Check size={12} aria-hidden /> Witnessed 2 Dec 2026
            </m.span>
          )}
        </m.article>

        <AnimatePresence mode="wait">
          {stage === 0 && <Checked key="checked" />}
          {stage === 1 && <SignSheet key="sign" hex={sig} />}
          {stage === 2 && <Receipt key="receipt" />}
          {stage === 3 && <QDay key="qday" />}
          {stage === 4 && <Forgery key="forgery" />}
        </AnimatePresence>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className={styles.play}
          onClick={() => setUserPaused((p) => !p)}
          aria-label={userPaused ? "Play the story" : "Pause the story"}
        >
          {userPaused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
        </button>
        <ol className={styles.steps}>
          {STAGES.map((s, i) => (
            <li key={s.key}>
              <button
                type="button"
                className={styles.step}
                data-state={i < stage ? "done" : i === stage ? "active" : "todo"}
                onClick={() => go(i)}
                aria-current={i === stage ? "step" : undefined}
              >
                <span className={styles.bar}>
                  <span className={styles.barFill} ref={i === stage ? fill : undefined} />
                </span>
                <span className={styles.stepLabel}>{s.label}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function describe(stage: number): string {
  return [
    "An offer email from Northwind Labs arrives with a valid DKIM signature.",
    `QoreX signs the email's fingerprint with an ML-DSA-87 key: ${SIG_BYTES.toLocaleString("en-US")} bytes.`,
    `QoreChain verifies the signature and records the witness in block ${BLOCK}.`,
    "2033: a quantum computer recovers Northwind's RSA key.",
    "A forged copy with a lower salary carries a valid DKIM signature, but it was never witnessed before the key fell, so it is rejected.",
  ][stage]!;
}

function MailHead({ forged }: { forged?: boolean }) {
  return (
    <header className={styles.head}>
      <span className={styles.avatar} aria-hidden>
        N
      </span>
      <div className={styles.who}>
        <span className={styles.from}>Northwind Labs People Team</span>
        <span className={styles.addr}>people@northwind-labs.example</span>
      </div>
      <span className={styles.date}>{forged ? "“2 Dec 2026”" : "2 Dec 2026"}</span>
      <p className={styles.subject}>Your offer from Northwind Labs</p>
    </header>
  );
}

const CHECKS = [
  ["Signed by", "northwind-labs.example"],
  ["DKIM", "rsa-sha256 · 2048-bit key · valid"],
  ["Body", "matches its signed hash"],
] as const;

function Checked() {
  return (
    <m.div
      className={styles.checked}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10, transition: { duration: 0.2 } }}
      transition={{ duration: 0.5, ease, delay: 0.25 }}
      aria-hidden
    >
      <span className={styles.checkedHead}>
        <LogoMark size={18} /> Checked in your browser
      </span>
      <ul>
        {CHECKS.map(([k, v], i) => (
          <m.li key={k} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.55 + i * 0.28, duration: 0.4 }}>
            <Check size={12} />
            <span>{k}</span>
            <b>{v}</b>
          </m.li>
        ))}
      </ul>
    </m.div>
  );
}

function SignSheet({ hex }: { hex: string }) {
  const reduce = useReducedMotion();
  const [p, setP] = useState(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 2600);
      setP(1 - Math.pow(1 - t, 2));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  const bytes = Math.round(p * SIG_BYTES);
  const shown = hex.slice(0, Math.max(64, Math.round(p * 64 * 7)));
  const lines = shown.match(/.{1,64}/g)?.slice(-5) ?? [];

  return (
    <m.div
      className={styles.sheet}
      initial={{ y: "105%" }}
      animate={{ y: 0 }}
      exit={{ y: "105%", transition: { duration: 0.35, ease: [0.7, 0, 0.84, 0] } }}
      transition={{ duration: 0.6, ease }}
      aria-hidden
    >
      <div className={styles.sheetHead}>
        <span className={styles.qorex}>Q</span>
        <div>
          <b>QoreX</b>
          <span>Sign a statement for Arq</span>
        </div>
        <span className={styles.approved}>
          <Check size={12} aria-hidden /> Approved
        </span>
      </div>
      <p className={styles.statement}>
        arq-v1 · commitment <code>{short(demo.commitment, 10, 6)}</code>
      </p>
      <pre className={styles.hex}>
        {lines.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </pre>
      <div className={styles.sheetFoot}>
        <span>ML-DSA-87 signature</span>
        <span className="tabular">
          {bytes.toLocaleString("en-US")} / {SIG_BYTES.toLocaleString("en-US")} bytes
        </span>
      </div>
      <span className={styles.meter}>
        <span style={{ transform: `scaleX(${p})` }} />
      </span>
    </m.div>
  );
}

function Receipt() {
  return (
    <m.a
      className={styles.receipt}
      href={explorerTx(demo.txHash)}
      target="_blank"
      rel="noreferrer"
      tabIndex={-1}
      initial={{ y: 30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 20, opacity: 0, transition: { duration: 0.25 } }}
      transition={{ duration: 0.55, ease, delay: 0.45 }}
      aria-hidden
    >
      <span className={styles.receiptIcon}>
        <Check size={15} aria-hidden />
      </span>
      <div>
        <b>Witnessed on QoreChain</b>
        <span>
          pqcVerify passed · block <span className="tabular">{BLOCK}</span>
        </span>
      </div>
      <code>{short(demo.txHash)}</code>
    </m.a>
  );
}

function QDay() {
  const reduce = useReducedMotion();
  const [year, setYear] = useState(reduce ? 2033 : 2026);
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setYear((y) => (y < 2033 ? y + 1 : y)), 190);
    return () => clearInterval(id);
  }, [reduce]);
  return (
    <m.div className={styles.qday} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} aria-hidden>
      <span className={styles.ff}>Fast-forward</span>
      <span className={`${styles.bigYear} tabular`}>{year}</span>
      <p>
        A quantum computer recovers <b>northwind-labs.example</b>'s RSA key. Anyone can now sign mail as Northwind, dated any day they like.
      </p>
    </m.div>
  );
}

function Forgery() {
  return (
    <m.article
      className={`${styles.mail} ${styles.forged} scheme-light`}
      initial={{ y: 90, opacity: 0, rotate: 2 }}
      animate={{ y: 26, opacity: 1, rotate: 0 }}
      exit={{ y: 60, opacity: 0, transition: { duration: 0.3 } }}
      transition={{ duration: 0.7, ease }}
      aria-hidden
    >
      <MailHead forged />
      <p className={styles.body}>
        Your base salary is <mark className={styles.changed}>€48,000</mark> a year, and you are expected in our{" "}
        <mark className={styles.changed}>Rotterdam office five days a week</mark>.
      </p>
      <ul className={styles.checks}>
        <li>
          <span>DKIM signature</span>
          <span className={styles.warnTag}>
            <AlertTriangle size={12} aria-hidden /> valid, but forgeable
          </span>
        </li>
        <li>
          <span>Witnessed before RSA fell</span>
          <span className={styles.failTag}>
            <X size={12} aria-hidden /> never
          </span>
        </li>
      </ul>
      <m.p
        className={styles.verdict}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9, duration: 0.5, ease }}
      >
        <X size={15} aria-hidden /> Rejected: this copy didn't exist before the key fell.
      </m.p>
    </m.article>
  );
}

/** The real ML-DSA-87 signature from the demo witness transaction, for the signing animation. */
function useSignatureHex(): string {
  const [hex, setHex] = useState(() => pseudoHex(demo.commitment, SIG_BYTES));
  useEffect(() => {
    let live = true;
    rpc<{ input?: string } | null>("eth_getTransactionByHash", [demo.txHash])
      .then((tx) => {
        // witness(bytes32,bytes32,bytes32,bytes): selector, 3 words, offset, length, then the signature.
        const input = tx?.input ?? "";
        const start = 2 + 8 + 64 * 5;
        const sig = input.slice(start, start + SIG_BYTES * 2);
        if (live && sig.length === SIG_BYTES * 2) setHex(sig);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return hex;
}

function pseudoHex(seed: string, bytes: number): string {
  let x = parseInt(seed.slice(2, 10), 16) || 1;
  let out = "";
  for (let i = 0; i < bytes; i++) {
    x = (x * 1103515245 + 12345) >>> 0;
    out += ((x >>> 16) & 0xff).toString(16).padStart(2, "0");
  }
  return out;
}
