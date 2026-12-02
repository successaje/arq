import { useCallback, useEffect, useState } from "react";
import type { Hex } from "viem";
import { publicClient, registryAbi, scanRegistryHistory } from "../../lib/chain";
import { config } from "../../lib/config";
import { type EvidenceRecord, listRecords } from "./store";

export interface RemoteWitness {
  commitment: Hex;
  txHash: Hex;
  blockNumber: bigint;
}

/**
 * The vault list: details from this device, joined with the account's witnesses
 * on QoreChain. Witnesses with no local details were made on another device.
 */
export function useRecords(account?: Hex) {
  const [records, setRecords] = useState<EvidenceRecord[]>();
  const [remote, setRemote] = useState<RemoteWitness[]>([]);
  const [chainError, setChainError] = useState(false);

  const refresh = useCallback(async () => {
    if (!account) return;
    const local = await listRecords(account);
    setRecords(local);
    if (!config.registry) return;
    try {
      const registry = config.registry;
      const logs = await scanRegistryHistory((fromBlock, toBlock) =>
        publicClient.getContractEvents({
          address: registry,
          abi: registryAbi,
          eventName: "Witnessed",
          args: { witness: account },
          fromBlock,
          toBlock,
        }),
      );
      const known = new Set(local.map((r) => r.commitment.toLowerCase()));
      setRemote(
        logs
          .filter((l) => l.args.commitment && !known.has(l.args.commitment.toLowerCase()))
          .map((l) => ({ commitment: l.args.commitment!, txHash: l.transactionHash!, blockNumber: l.blockNumber! }))
          .reverse(),
      );
      setChainError(false);
    } catch {
      setChainError(true);
    }
  }, [account]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { records, remote, chainError, refresh };
}
