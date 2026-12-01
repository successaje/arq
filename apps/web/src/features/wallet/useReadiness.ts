import { useCallback, useEffect, useState } from "react";
import type { Hex } from "viem";
import { PQC_KEY_STATUS, pqcKeyStatusAbi, publicClient } from "../../lib/chain";

export type PqcState = "loading" | "ready" | "unregistered" | "no-proof" | "unavailable";

/**
 * Whether the account can witness: ArqRegistry requires an ML-DSA-87 key that is
 * registered AND possession-proven (pqcKeyStatus precompile, 0x…0a02).
 * QoreX registers it, with a proof, on the account's first native transaction.
 */
export function usePqcReadiness(evm?: Hex) {
  const [state, setState] = useState<PqcState>("loading");

  const refresh = useCallback(async () => {
    if (!evm) return;
    setState("loading");
    try {
      const [registered, algorithmId, , possessionProven] = await publicClient.readContract({
        address: PQC_KEY_STATUS,
        abi: pqcKeyStatusAbi,
        functionName: "pqcKeyStatus",
        args: [evm],
      });
      if (!registered || algorithmId !== 1) setState("unregistered");
      else if (!possessionProven) setState("no-proof");
      else setState("ready");
    } catch {
      // Empty return data: the precompile is not active (e.g. mainnet) or the RPC failed.
      setState("unavailable");
    }
  }, [evm]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { state, refresh };
}
