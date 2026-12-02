/**
 * describeError is the only thing people see when a witness fails, so each
 * registry revert and wallet failure must map to an actionable message, and raw
 * RPC text must never leak through.
 */
import { BaseError, ContractFunctionRevertedError, encodeErrorResult } from "viem";
import { describe, expect, it } from "vitest";
import { RegistryNotConfiguredError, registryAbi } from "../src/lib/chain";
import { describeError } from "../src/lib/errors";

const commitment = `0x${"2a".repeat(32)}` as const;
const account = "0x0cb66f9bb7f5acf3aab10dd2544b60203bf739f6" as const;

/** A revert as viem reports it from simulateContract / writeContract. */
const reverted = (data: `0x${string}`) => new ContractFunctionRevertedError({ abi: registryAbi, data, functionName: "witness" });

/** A revert as some wallets report it: raw revert data on a nested cause. */
const walletReverted = (data: `0x${string}`) =>
  new BaseError("Execution reverted", { cause: Object.assign(new Error("execution reverted"), { data }) });

describe("describeError", () => {
  it("treats a cancelled QoreX prompt as harmless and retryable", () => {
    const byCode = describeError(Object.assign(new Error("Request failed"), { code: 4001 }));
    expect(byCode).toMatchObject({ code: "rejected", retry: true });
    expect(describeError(new Error("User rejected the request.")).code).toBe("rejected");
  });

  it("decodes registry reverts reported by viem", () => {
    const already = describeError(reverted(encodeErrorResult({ abi: registryAbi, errorName: "AlreadyWitnessed", args: [commitment] })));
    expect(already).toMatchObject({ code: "already-witnessed", retry: false });

    const badSig = describeError(reverted(encodeErrorResult({ abi: registryAbi, errorName: "BadSignature" })));
    expect(badSig).toMatchObject({ code: "bad-signature", retry: true });

    const inactive = describeError(reverted(encodeErrorResult({ abi: registryAbi, errorName: "PrecompileInactive" })));
    expect(inactive.code).toBe("precompile-inactive");
  });

  it("decodes registry reverts that arrive as raw data on a nested cause", () => {
    const err = walletReverted(encodeErrorResult({ abi: registryAbi, errorName: "PqcKeyNotUsable", args: [account] }));
    expect(describeError(err)).toMatchObject({ code: "pqc-key", retry: false });
  });

  it("explains a build without a registry", () => {
    expect(describeError(new RegistryNotConfiguredError())).toMatchObject({ code: "registry-missing", retry: false });
  });

  it("recognises missing EVM windows, wrong networks and network failures", () => {
    expect(describeError(new Error("evm window expired for this account")).code).toBe("no-window");
    expect(describeError(new Error("chain mismatch: expected 9800")).code).toBe("wrong-network");
    expect(describeError(new Error("Failed to fetch")).code).toBe("network");
    expect(describeError(new Error("HTTP request failed. Status: 429")).code).toBe("network");
  });

  it("does not mistake words that merely contain 'rate', 'fetch' or '429' for network trouble", () => {
    for (const message of [
      "could not generate the ML-DSA-87 signature",
      "separate statement kinds share one nonce",
      "prefetched statement is stale",
      "no account at 0x4291aa00",
    ]) {
      expect(describeError(new Error(message)).code, message).toBe("unknown");
    }
    expect(describeError(new Error("rate limit exceeded")).code).toBe("network");
    expect(describeError(new Error("429 Too Many Requests")).code).toBe("network");
  });

  it("never shows raw RPC text, even for errors it does not know", () => {
    const raw = "internal error: panic at 0xdeadbeef (stack: evm/keeper.go:412)";
    const friendly = describeError(new Error(raw));
    expect(friendly).toMatchObject({ code: "unknown", retry: true });
    expect(`${friendly.title} ${friendly.detail}`).not.toMatch(/deadbeef|keeper|panic/);
  });
});
