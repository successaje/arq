import { ArrowRight, Check, ExternalLink, Puzzle, RotateCw, ShieldCheck, Smartphone } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { encode } from "uqr";
import { config, qorexDeepLink } from "../../lib/config";
import { shortAddress } from "../../lib/format";
import type { FriendlyError } from "../../lib/errors";
import { Button, Dialog, ErrorCallout, isSetupError, LogoMark } from "../../ui";
import { Identicon } from "./Identicon";
import { getQorex } from "./qorex";
import { useWallet } from "./WalletProvider";
import styles from "./ConnectDialog.module.css";

type Phase = "idle" | "connecting" | "done" | "error";

/**
 * Connecting, made obvious:
 *  - QoreX in this browser: connect straight away and show what to approve.
 *  - No QoreX: install it, or scan a code that opens Arq inside the QoreX phone app
 *    (QoreX has no WalletConnect; its in-app browser is how phones connect).
 */
export function ConnectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { status, account, error, connect } = useWallet();
  const [phase, setPhase] = useState<Phase>("idle");
  const started = useRef(false);
  const phone = useIsPhone();

  // Keep the last problem on screen while a quiet re-check runs (connect clears it).
  const lastError = useRef<FriendlyError>();
  if (error) lastError.current = error;
  const problem = error ?? lastError.current;

  const start = async (quiet = false) => {
    if (!quiet) setPhase("connecting");
    const acc = await connect();
    if (acc) {
      setPhase("done");
      setTimeout(onClose, 1200);
    } else setPhase("error");
  };

  // Network and account fixes happen inside QoreX. Re-check when QoreX says something
  // changed, or when the person comes back to this tab (the phone app sends no events).
  const fixInQorex = open && phase === "error" && !!problem && (problem.code === "wrong-network" || problem.code === "evm-account" || problem.code === "account-mismatch");
  useEffect(() => {
    if (!fixInQorex) return;
    const evm = getQorex()?.evm as unknown as { on?: (e: string, f: () => void) => void; removeListener?: (e: string, f: () => void) => void } | undefined;
    let timer: number | undefined;
    const recheck = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void start(true), 400);
    };
    const onVisible = () => document.visibilityState === "visible" && recheck();
    evm?.on?.("chainChanged", recheck);
    evm?.on?.("accountsChanged", recheck);
    window.addEventListener("qorex_keystorechange", recheck);
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      evm?.removeListener?.("chainChanged", recheck);
      evm?.removeListener?.("accountsChanged", recheck);
      window.removeEventListener("qorex_keystorechange", recheck);
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixInQorex]);

  // Opening the dialog with QoreX present is the click that connects.
  useEffect(() => {
    if (!open) {
      started.current = false;
      return;
    }
    if (status === "connected") {
      setPhase("done");
      return;
    }
    if (status === "disconnected" && !started.current) {
      started.current = true;
      void start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, status]);

  const missing = status === "missing";
  const setup = phase === "error" && !!problem && isSetupError(problem.code);
  const title = phase === "done" ? "You're connected" : missing ? "Connect QoreX" : setup ? "One step in QoreX" : "Connecting to QoreX";

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <AnimatePresence mode="wait" initial={false}>
        {phase === "done" && account ? (
          <m.div key="done" className={styles.done} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
            <svg className={styles.tick} viewBox="0 0 52 52" aria-hidden>
              <circle cx="26" cy="26" r="24" />
              <path d="M15 27l7 7 15-16" />
            </svg>
            <p className={styles.acct}>
              <Identicon address={account.evm} size={22} />
              <span className="mono">{shortAddress(account.native)}</span>
            </p>
            <p className="muted">Arq can now ask QoreX to sign. It never sees your keys.</p>
          </m.div>
        ) : missing ? (
          <m.div key="missing" className={styles.options} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <p className={styles.lede}>
              Arq signs with <b>QoreX</b>, QoreChain's wallet. Its keys are post-quantum (ML-DSA-87), which is what makes your witnesses last.
            </p>
            {phone ? <PhoneOption /> : <ExtensionOption />}
            {phone ? <ExtensionOption compact /> : <PhoneOption />}
            <p className={styles.skip}>
              No wallet needed to check an email.{" "}
              <Link to="/verify" onClick={onClose}>
                Open the checker <ArrowRight size={13} aria-hidden />
              </Link>
            </p>
          </m.div>
        ) : (
          <m.div key="connecting" className={styles.connecting} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className={styles.handshake} data-state={setup ? "waiting" : phase} aria-hidden>
              <span className={`${styles.node} ${styles.arq}`}>
                <LogoMark size={30} />
              </span>
              <span className={styles.wire}>
                <span className={styles.packet}>
                  <ShieldCheck size={13} />
                </span>
              </span>
              <span className={`${styles.node} ${styles.qx}`}>Q</span>
            </div>
            {phase === "error" && problem ? (
              <>
                <ErrorCallout error={problem} />
                {fixInQorex && (
                  <p className={styles.watching}>
                    <span className={styles.watchDot} aria-hidden /> Arq carries on by itself once QoreX is ready.
                  </p>
                )}
                <div className={styles.row}>
                  <Button onClick={() => void start()} iconLeft={<RotateCw size={15} aria-hidden />}>
                    {setup ? "Check again" : "Try again"}
                  </Button>
                  <Button variant="ghost" onClick={onClose}>
                    Not now
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className={styles.ask}>Approve the request in QoreX</p>
                <ul className={styles.scope}>
                  <li>
                    <Check size={14} aria-hidden /> Share your QoreChain address with Arq
                  </li>
                  <li>
                    <Check size={14} aria-hidden /> Switch QoreX to the {config.networkLabel} if needed
                  </li>
                  <li className={styles.never}>
                    <ShieldCheck size={14} aria-hidden /> Arq can't move funds or read your keys
                  </li>
                </ul>
              </>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </Dialog>
  );
}

function ExtensionOption({ compact }: { compact?: boolean }) {
  return (
    <div className={`${styles.option} ${compact ? styles.compact : ""}`}>
      <span className={styles.optIcon}>
        <Puzzle size={18} aria-hidden />
      </span>
      <div className={styles.optBody}>
        <b>QoreX for your browser</b>
        <span>Not found in this browser. Install it, then reload this page.</span>
        <div className={styles.row}>
          <a className={styles.linkBtn} href={config.qorexUrl} target="_blank" rel="noreferrer">
            Get QoreX <ExternalLink size={13} aria-hidden />
          </a>
          <button type="button" className={styles.textBtn} onClick={() => window.location.reload()}>
            <RotateCw size={13} aria-hidden /> I've installed it
          </button>
        </div>
      </div>
    </div>
  );
}

function PhoneOption() {
  const phone = useIsPhone();
  const target = useMemo(() => qorexDeepLink(new URL(`${import.meta.env.BASE_URL}app`, window.location.origin).href), []);
  return (
    <div className={styles.option}>
      <span className={styles.optIcon}>
        <Smartphone size={18} aria-hidden />
      </span>
      <div className={styles.optBody}>
        <b>QoreX on your phone</b>
        {phone ? (
          <>
            <span>Open Arq inside the QoreX app's browser and connect there.</span>
            <div className={styles.row}>
              <a className={styles.linkBtn} href={target}>
                Open in QoreX <ExternalLink size={13} aria-hidden />
              </a>
            </div>
          </>
        ) : (
          <span>Scan with your phone's camera. Arq opens inside the QoreX app, ready to connect.</span>
        )}
      </div>
      {!phone && <QrCode value={target} />}
    </div>
  );
}

function QrCode({ value }: { value: string }) {
  const svg = useMemo(() => {
    const { data, size } = encode(value, { ecc: "H", border: 0 });
    const hole = Math.ceil(size * 0.22) | 1;
    const lo = (size - hole) / 2;
    const finder = (x: number, y: number) => (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
    const dots: string[] = [];
    data.forEach((row, y) =>
      row.forEach((on, x) => {
        if (!on || finder(x, y)) return;
        if (x >= lo && x < lo + hole && y >= lo && y < lo + hole) return;
        dots.push(`<rect x="${x + 0.08}" y="${y + 0.08}" width="0.84" height="0.84" rx="0.3"/>`);
      }),
    );
    const eye = (x: number, y: number) =>
      `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.8" fill="none" stroke="currentColor" stroke-width="1"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.9"/>`;
    return {
      size,
      lo,
      hole,
      body: `<g fill="currentColor">${dots.join("")}${eye(0, 0)}${eye(size - 7, 0)}${eye(0, size - 7)}</g>`,
    };
  }, [value]);
  return (
    <div className={styles.qr} role="img" aria-label="QR code that opens Arq in the QoreX phone app">
      <svg viewBox={`-1 -1 ${svg.size + 2} ${svg.size + 2}`} dangerouslySetInnerHTML={{ __html: svg.body }} />
      <span className={styles.qrMark}>
        <LogoMark size={26} />
      </span>
    </div>
  );
}

function useIsPhone(): boolean {
  const query = "(max-width: 640px), (pointer: coarse)";
  const [phone, setPhone] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setPhone(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}
