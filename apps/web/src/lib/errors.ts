/**
 * Turn wallet, RPC and contract failures into messages people can act on.
 * Never show stack traces. When we can't name the problem, keep the wallet's own
 * one-line message so the user (and we) can see what actually happened.
 */
import { BaseError, ContractFunctionRevertedError, decodeErrorResult, type Hex } from "viem";
import { registryAbi } from "./chain";

export interface FriendlyError {
  title: string;
  detail: string;
  /** What to do, in order, when it takes more than "try again" */
  steps?: string[];
  /** The wallet's own words, shown on request when we couldn't name the problem */
  raw?: string;
  /** Whether trying again unchanged makes sense */
  retry: boolean;
  /** Stable code for UI branching */
  code:
    | "rejected"
    | "locked"
    | "pqc-key"
    | "no-window"
    | "already-witnessed"
    | "precompile-inactive"
    | "bad-signature"
    | "network"
    | "wrong-network"
    | "evm-account"
    | "account-mismatch"
    | "outdated"
    | "not-allowed"
    | "registry-missing"
    | "unknown";
}

function messageOf(err: unknown): string {
  if (err instanceof BaseError) return `${err.shortMessage} ${err.details ?? ""}`;
  if (err instanceof Error) return err.message;
  // EIP-1193 providers often reject with a plain { code, message } object.
  if (err && typeof err === "object" && typeof (err as { message?: unknown }).message === "string") return (err as { message: string }).message;
  return String(err);
}

/** QoreX puts a machine-readable reason on some refusals (e.g. pqc-key-missing). */
function reasonOf(err: unknown): string | undefined {
  const e = err as { reason?: unknown; data?: { reason?: unknown }; cause?: unknown } | undefined;
  const r = e?.reason ?? e?.data?.reason;
  if (typeof r === "string") return r;
  return e?.cause && e.cause !== err ? reasonOf(e.cause) : undefined;
}

/** The innermost EIP-1193 code; viem wraps provider errors. */
function codeOf(err: unknown): number | undefined {
  if (err instanceof BaseError) {
    const inner = err.walk((e) => typeof (e as { code?: unknown }).code === "number") as { code?: number } | null;
    if (inner?.code !== undefined) return inner.code;
  }
  const c = (err as { code?: unknown })?.code;
  return typeof c === "number" ? c : undefined;
}

function revertName(err: unknown): string | undefined {
  if (err instanceof BaseError) {
    const revert = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) return revert.data?.errorName;
    const data = (err.walk((e) => typeof (e as { data?: unknown }).data === "string") as { data?: Hex } | null)?.data;
    if (data && data.length >= 10) {
      try {
        return decodeErrorResult({ abi: registryAbi, data }).errorName;
      } catch {
        /* not one of ours */
      }
    }
  }
  return undefined;
}

export function describeError(err: unknown): FriendlyError {
  const msg = messageOf(err);
  const code = codeOf(err);
  const reason = reasonOf(err);
  const name = revertName(err) ?? (err as Error)?.name;

  if (code === 4001 || /user (rejected|denied|cancel)|rejected the request|request rejected|signature rejected|cancelled/i.test(msg)) {
    return { code: "rejected", retry: true, title: "You cancelled in QoreX", detail: "Nothing was recorded. You can try again whenever you're ready." };
  }
  if (/\b(wallet|qorex) is locked\b/i.test(msg)) {
    return { code: "locked", retry: true, title: "QoreX is locked", detail: "Open QoreX, enter your password, then try again." };
  }
  if (name === "WrongNetworkError" || code === 4902 || /does not match the (active network|target chain)|switch the network in QoreX|wrong network|unsupported chain|chain mismatch/i.test(msg)) {
    return {
      code: "wrong-network",
      retry: true,
      title: "Switch QoreX to testnet",
      detail: "Arq runs on QoreChain's diana testnet, and QoreX starts on mainnet. A website can't switch it for you:",
      steps: [
        "Browser extension: open QoreX and tap the version number at the bottom seven times to turn on Developer mode. Then tap Switch to testnet (diana).",
        "Phone app: open Settings and turn on Use testnet (developers).",
      ],
    };
  }
  if (name === "EvmAccountRequiredError" || /coin.?118|cannot send on QoreChain's EVM lane/i.test(msg)) {
    return {
      code: "evm-account",
      retry: true,
      title: "Use an Ethereum-style account in QoreX",
      detail:
        "Arq records each witness with a transaction on QoreChain's EVM lane, and only Ethereum-style (coin 60) accounts can send there. The account selected in QoreX is a QoreChain (coin 118) account.",
      steps: [
        "In QoreX, open Your accounts.",
        "Tap Add an Ethereum account (coin 60), or pick one you already have. It's labelled Ethereum · coin 60.",
        "Make it the active account, then connect again.",
      ],
    };
  }
  if (name === "AccountMismatchError") {
    return {
      code: "account-mismatch",
      retry: true,
      title: "QoreX gave Arq two different accounts",
      detail: "Its QoreChain and EVM sides answered with different addresses, so Arq can't tell which one is yours. Select one Ethereum-style (coin 60) account in QoreX, then try again.",
    };
  }
  if (name === "SignArbitraryUnsupportedError") {
    return { code: "outdated", retry: false, title: "Update QoreX", detail: "This version of QoreX can't sign messages yet. Update to extension 0.4.6 or app 1.2.6 (or later), then try again." };
  }
  if (name === "RegistryNotConfiguredError") {
    return { code: "registry-missing", retry: false, title: "Arq isn't connected to a registry", detail: "This build has no registry address configured. Nothing was sent." };
  }
  if (name === "AlreadyWitnessed") {
    return { code: "already-witnessed", retry: false, title: "This email is already witnessed", detail: "Your vault already recorded this exact email. Its proof is in your vault." };
  }
  if (name === "PqcKeyNotUsable" || reason === "pqc-key-missing" || /PqcKeyNotUsable|pqc-key-missing|no ML-DSA|post-quantum key may not be registered|KEY_NOT_REGISTERED/i.test(msg)) {
    return {
      code: "pqc-key",
      retry: false,
      title: "Your post-quantum key isn't ready",
      detail: "Arq needs your account's ML-DSA-87 key registered with proof of possession. Make any transfer from QoreX on testnet to register it, then try again.",
    };
  }
  if (name === "PrecompileInactive") {
    return { code: "precompile-inactive", retry: false, title: "This network can't verify post-quantum signatures", detail: "The PQC precompiles are only active on the QoreChain testnet so far. Switch QoreX to testnet." };
  }
  if (name === "BadSignature") {
    return { code: "bad-signature", retry: true, title: "The signature didn't match", detail: "QoreChain rejected the ML-DSA-87 signature, often because another Arq action happened in between. Try again; nothing was recorded." };
  }
  if (/code[ =:]+2[67]\b|evm (authorisation|authorization)? ?window|no window|window (expired|exhausted)/i.test(msg)) {
    return { code: "no-window", retry: true, title: "QoreX needs an EVM window for Arq", detail: "Open a window in QoreX that allows the Arq registry (QoreX usually offers this when you approve). Then try again." };
  }
  if (/fetch|network|timeout|timed out|HTTP request failed|Failed to fetch|429|rate/i.test(msg)) {
    return { code: "network", retry: true, title: "QoreChain didn't answer", detail: "The network may be busy or your connection dropped. Your data is safe; try again in a moment." };
  }
  if (code === 4100 || code === 4200) {
    return { code: "not-allowed", retry: true, title: "QoreX didn't allow that request", detail: "QoreX explained why below. Fix that in QoreX, then try again.", raw: clean(msg) };
  }
  return { code: "unknown", retry: true, title: "Something went wrong", detail: "Nothing was lost. Try again, and if it keeps happening, reload the page.", raw: clean(msg) };
}

/** One readable line, never a stack trace. */
function clean(msg: string): string | undefined {
  const line = msg.split("\n")[0].replace(/\s+/g, " ").trim();
  return line && line !== "[object Object]" ? line.slice(0, 280) : undefined;
}
