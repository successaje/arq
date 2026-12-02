/**
 * Getting an account ready to witness, one clear step at a time:
 *   1. QoreX connected (or how to get it)
 *   2. The account's ML-DSA-87 key registered with proof of possession
 *   3. A vault on this device, with its recovery code saved
 */
import { Check, KeyRound, ShieldCheck, Wallet } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button, Callout, Field, Input, Skeleton, WaxSeal } from "../../ui";
import { RecoveryCode } from "../vault/RecoveryCode";
import { useVault } from "../vault/VaultProvider";
import { usePqcReadiness } from "../wallet/useReadiness";
import { useConnectUi } from "../wallet/ConnectProvider";
import { useWallet } from "../wallet/WalletProvider";
import styles from "./Setup.module.css";

type StepStatus = "done" | "current" | "todo";

function Step({ n, title, status, icon, children }: { n: number; title: string; status: StepStatus; icon: ReactNode; children?: ReactNode }) {
  return (
    <li className={`${styles.step} ${styles[status]}`} aria-current={status === "current" ? "step" : undefined}>
      <span className={styles.marker} aria-hidden>
        {status === "done" ? <Check size={16} strokeWidth={2.75} /> : icon}
      </span>
      <div className={styles.stepBody}>
        <h3 className={styles.stepTitle}>
          <span className="visually-hidden">Step {n}: </span>
          {title}
          {status === "done" && <span className="visually-hidden"> (done)</span>}
        </h3>
        {status === "current" && <div className={styles.stepContent}>{children}</div>}
      </div>
    </li>
  );
}

function ConnectStep() {
  const { status, error } = useWallet();
  const { openConnect } = useConnectUi();
  if (status === "detecting") return <Skeleton height={40} width={180} />;
  return (
    <>
      <p>
        {status === "missing"
          ? "Arq signs with QoreX, QoreChain's wallet. It isn't in this browser yet: install it, or open Arq in the QoreX phone app."
          : "Connect the account you want your witnesses to belong to. Arq only asks QoreX to sign; it never sees your keys."}
      </p>
      {error && status !== "missing" && (
        <Callout kind="error" title={error.title}>
          {error.detail}
        </Callout>
      )}
      <div className={styles.row}>
        <Button onClick={openConnect} loading={status === "connecting"} loadingLabel="Waiting for QoreX…" iconLeft={<Wallet size={16} aria-hidden />}>
          {status === "missing" ? "Get set up with QoreX" : "Connect QoreX"}
        </Button>
      </div>
    </>
  );
}

function PqcStep({ state, refresh }: ReturnType<typeof usePqcReadiness>) {
  if (state === "loading") return <Skeleton height={20} width={260} />;
  const copy = {
    unregistered: {
      title: "This account hasn't registered its post-quantum key yet",
      text: "QoreX registers your ML-DSA-87 key, with proof that you hold it, on your first native transaction. Send any small amount of test QOR from QoreX (to yourself is fine), then check again.",
    },
    "no-proof": {
      title: "Your post-quantum key was registered without a proof of possession",
      text: "Arq only accepts keys the chain has seen you prove. Rotate or re-register the key from QoreX (Security → Post-quantum key), then check again.",
    },
    unavailable: {
      title: "Couldn't read your key status",
      text: "QoreChain didn't answer, or QoreX is on a network without post-quantum precompiles (they're live on testnet only so far).",
    },
    ready: { title: "", text: "" },
  }[state];
  return (
    <>
      <Callout kind="warn" title={copy.title}>
        {copy.text}
      </Callout>
      <div className={styles.row}>
        <Button variant="secondary" onClick={() => void refresh()}>
          Check again
        </Button>
      </div>
    </>
  );
}

function VaultStep() {
  const { account } = useWallet();
  const { vault, create, restore, confirmBackup } = useVault();
  const [mode, setMode] = useState<"choose" | "restore">("choose");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [saved, setSaved] = useState(false);

  if (vault && !vault.backedUp) {
    return (
      <>
        <p>
          This is your vault's recovery code. It opens your sealed copies and re-derives your proofs on any device.{" "}
          <strong>Arq can't recover it for you.</strong>
        </p>
        <RecoveryCode code={vault.recoveryCode} account={account?.native} />
        <label className={styles.confirm}>
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          I've saved it somewhere safe (a password manager or on paper).
        </label>
        <div className={styles.row}>
          <Button onClick={confirmBackup} disabled={!saved}>
            Continue
          </Button>
        </div>
      </>
    );
  }

  if (mode === "restore") {
    return (
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          try {
            restore(code);
          } catch (err) {
            setCodeError((err as Error).message);
          }
        }}
      >
        <Field label="Recovery code" hint="Starts with ARQ1. Dashes and spaces don't matter." error={codeError}>
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              mono
              autoComplete="off"
              spellCheck={false}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setCodeError(undefined);
              }}
              placeholder="ARQ1-…"
            />
          )}
        </Field>
        <div className={styles.row}>
          <Button type="submit" disabled={!code.trim()}>
            Restore vault
          </Button>
          <Button variant="ghost" onClick={() => setMode("choose")}>
            Back
          </Button>
        </div>
      </form>
    );
  }

  return (
    <>
      <p>
        Your vault is a key kept on this device. It seals your private copy of every email you witness, so nobody can
        read it later, and it lets you re-derive any proof from the email alone.
      </p>
      <div className={styles.row}>
        <Button onClick={() => create()} iconLeft={<KeyRound size={16} aria-hidden />}>
          Create my vault
        </Button>
        <Button variant="ghost" onClick={() => setMode("restore")}>
          I have a recovery code
        </Button>
      </div>
    </>
  );
}

export function useSetupProgress() {
  const { status, account } = useWallet();
  const pqc = usePqcReadiness(account?.evm);
  const { vault } = useVault();
  const connected = status === "connected" && !!account;
  const keyReady = connected && pqc.state === "ready";
  const vaultReady = keyReady && !!vault && vault.backedUp;
  return { connected, keyReady, vaultReady, ready: vaultReady, pqc, loading: status === "detecting" || (connected && pqc.state === "loading") || (keyReady && vault === undefined) };
}

/** Renders the setup checklist until the account can witness, then `children`. */
export function RequireReady({ intro, children }: { intro: ReactNode; children: ReactNode }) {
  const p = useSetupProgress();
  if (p.ready) return <>{children}</>;
  const st = (done: boolean, prevDone: boolean): StepStatus => (done ? "done" : prevDone ? "current" : "todo");
  const doneCount = [p.connected, p.keyReady, p.vaultReady].filter(Boolean).length;
  return (
    <section className={styles.setup} aria-labelledby="setup-title">
      <div className={styles.head}>
        <span className={styles.seal} aria-hidden>
          <WaxSeal size={68} />
        </span>
        <div>
          <p className="eyebrow">
            Step {Math.min(3, doneCount + 1)} of 3
          </p>
          <h1 id="setup-title" className={styles.title}>
            Set up Arq
          </h1>
          <p className="muted">{intro}</p>
        </div>
      </div>
      <div className={styles.progress} aria-hidden>
        <span style={{ transform: `scaleX(${doneCount / 3})` }} />
      </div>
      <ol className={styles.steps}>
        <Step n={1} title="Connect QoreX" status={st(p.connected, true)} icon={<Wallet size={16} />}>
          <ConnectStep />
        </Step>
        <Step n={2} title="Post-quantum key ready" status={st(p.keyReady, p.connected)} icon={<ShieldCheck size={16} />}>
          <PqcStep {...p.pqc} />
        </Step>
        <Step n={3} title="Create your vault" status={st(p.vaultReady, p.keyReady)} icon={<KeyRound size={16} />}>
          <VaultStep />
        </Step>
      </ol>
    </section>
  );
}
