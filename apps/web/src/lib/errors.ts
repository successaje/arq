/**
 * Turn wallet, RPC and contract failures into messages people can act on.
 * Never show raw RPC errors or stack traces to users.
 */
import { BaseError, ContractFunctionRevertedError, decodeErrorResult, type Hex } from "viem";
import { registryAbi } from "./chain";

export interface FriendlyError {
  title: string;
  detail: string;
  /** Whether trying again unchanged makes sense */
  retry: boolean;
  /** Stable code for UI branching */
  code:
    | "rejected"
    | "pqc-key"
    | "no-window"
    | "already-witnessed"
    | "precompile-inactive"
    | "bad-signature"
    | "network"
    | "wrong-network"
    | "registry-missing"
    | "unknown";
}

function messageOf(err: unknown): string {
  if (err instanceof BaseError) return `${err.shortMessage} ${err.details ?? ""}`;
  if (err instanceof Error) return err.message;
  return String(err);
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
  const code = (err as { code?: number })?.code;
  const name = revertName(err) ?? (err as Error)?.name;

  if (code === 4001 || /user (rejected|denied|cancel)|rejected the request|request rejected|cancelled/i.test(msg)) {
    return { code: "rejected", retry: true, title: "You cancelled in QoreX", detail: "Nothing was recorded. You can try again whenever you're ready." };
  }
  if (name === "RegistryNotConfiguredError") {
    return { code: "registry-missing", retry: false, title: "Arq isn't connected to a registry", detail: "This build has no registry address configured. Nothing was sent." };
  }
  if (name === "AlreadyWitnessed") {
    return { code: "already-witnessed", retry: false, title: "This email is already witnessed", detail: "Your vault already recorded this exact email. Its proof is in your vault." };
  }
  if (name === "PqcKeyNotUsable" || /PqcKeyNotUsable|no ML-DSA|post-quantum key may not be registered/i.test(msg)) {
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
  if (/chain ?id|wrong network|unsupported chain|chain mismatch/i.test(msg)) {
    return { code: "wrong-network", retry: true, title: "QoreX is on a different network", detail: "Switch QoreX to the QoreChain testnet (diana), then try again." };
  }
  // Whole words only: "generate", "separate" or an address containing 429 are not network trouble.
  if (/\bfetch\b|network|timeout|timed out|HTTP request failed|\b429\b|too many requests|rate.?limit/i.test(msg)) {
    return { code: "network", retry: true, title: "QoreChain didn't answer", detail: "The network may be busy or your connection dropped. Your data is safe; try again in a moment." };
  }
  return { code: "unknown", retry: true, title: "Something went wrong", detail: "Nothing was lost. Try again, and if it keeps happening, reload the page." };
}
