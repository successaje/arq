/**
 * Read access to QoreChain's EVM lane. Writes go through the user's QoreX
 * (features/wallet). All reads hit the public, CORS-open RPC directly.
 */
import { createPublicClient, defineChain, type Hex, http, parseAbi } from "viem";
import { config } from "./config";

export const qorechain = defineChain({
  id: config.evmChainId,
  name: `QoreChain ${config.networkLabel}`,
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [config.evmRpc] } },
  blockExplorers: { default: { name: "QoreScan", url: config.explorer } },
});

export const publicClient = createPublicClient({ chain: qorechain, transport: http(config.evmRpc, { retryCount: 2 }) });

export const registryAbi = parseAbi([
  "function witness(bytes32 commitment, bytes32 dkimKeyHash, bytes32 selectorHash, bytes mldsaSignature)",
  "function publishVaultKey(bytes mlkemPublicKey, bytes mldsaSignature)",
  "function witnesses(bytes32) view returns (address witness, uint64 blockNumber, uint64 timestamp, bytes32 dkimKeyHash, bytes32 selectorHash)",
  "function keySightings(bytes32, bytes32) view returns (address firstWitness, uint64 firstSeenBlock, uint64 firstSeenTime)",
  "function vaultKeyHash(address) view returns (bytes32)",
  "function nonces(address) view returns (uint256)",
  "function chainId() view returns (string)",
  "event Witnessed(bytes32 indexed commitment, address indexed witness, bytes32 indexed dkimKeyHash, bytes32 selectorHash, uint256 nonce)",
  "event VaultKeyPublished(address indexed account, bytes32 indexed keyHash, bytes mlkemPublicKey, uint256 nonce)",
  "error PrecompileInactive()",
  "error PqcKeyNotUsable(address account)",
  "error BadSignature()",
  "error AlreadyWitnessed(bytes32 commitment)",
  "error ZeroValue()",
  "error BadKeyLength(uint256 length)",
]);

export const pqcKeyStatusAbi = parseAbi([
  "function pqcKeyStatus(address account) view returns (bool registered, uint8 algorithmId, bytes pubkey, bool possessionProven)",
]);
export const PQC_KEY_STATUS = "0x0000000000000000000000000000000000000a02" as const;

export class RegistryNotConfiguredError extends Error {
  constructor() {
    super("Arq's registry address is not configured for this build.");
    this.name = "RegistryNotConfiguredError";
  }
}

export function registryAddress(): Hex {
  if (!config.registry) throw new RegistryNotConfiguredError();
  return config.registry;
}

export interface WitnessRecord {
  found: boolean;
  witness: Hex;
  blockNumber: bigint;
  /** unix seconds */
  timestamp: bigint;
  dkimKeyHash: Hex;
  selectorHash: Hex;
}

export async function readWitness(commitment: Hex): Promise<WitnessRecord> {
  const [witness, blockNumber, timestamp, dkimKeyHash, selectorHash] = await publicClient.readContract({
    address: registryAddress(),
    abi: registryAbi,
    functionName: "witnesses",
    args: [commitment],
  });
  return {
    found: witness !== "0x0000000000000000000000000000000000000000",
    witness,
    blockNumber,
    timestamp,
    dkimKeyHash,
    selectorHash,
  };
}

/** The transaction that witnessed `commitment`, from the registry's event log. */
export async function findWitnessTx(commitment: Hex): Promise<Hex | undefined> {
  const logs = await publicClient.getContractEvents({
    address: registryAddress(),
    abi: registryAbi,
    eventName: "Witnessed",
    args: { commitment },
    fromBlock: config.registryFromBlock,
  });
  return logs[0]?.transactionHash ?? undefined;
}
