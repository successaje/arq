import type { Hex } from "viem";

const env = import.meta.env;
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/**
 * Runtime configuration. Everything has a testnet default so a fresh checkout runs;
 * the deployed registry address and its block come from the build environment.
 */
export const config = {
  /** Cosmos chain id; statements and sealed copies are bound to it */
  chainId: str(env.VITE_QORE_CHAIN_ID) ?? "qorechain-diana",
  evmChainId: Number(str(env.VITE_QORE_EVM_CHAIN_ID) ?? 9800),
  networkLabel: str(env.VITE_QORE_NETWORK_LABEL) ?? "diana testnet",
  /** Public endpoints send CORS headers (since 28 Nov 2026): the browser talks to them directly */
  rest: str(env.VITE_QORE_REST_URL) ?? "https://api-testnet.qore.host",
  evmRpc: str(env.VITE_QORE_EVM_RPC_URL) ?? "https://evm-testnet.qore.host",
  explorer: str(env.VITE_QORE_EXPLORER_URL) ?? "https://explore.qore.network",
  /** ArqRegistry on diana (deployments/diana.json); override per build with VITE_ARQ_REGISTRY */
  registry: (str(env.VITE_ARQ_REGISTRY) ?? "0xe16cccd3e94e7932af8d016e30548eb2ed9d3b7f") as Hex | undefined,
  /** Block the registry was deployed at: history queries start here */
  registryFromBlock: BigInt(str(env.VITE_ARQ_REGISTRY_BLOCK) ?? "11123813"),
  repoUrl: "https://github.com/successaje/arq",
  qorexUrl: "https://qorechain.io/qorex",
  qorechainUrl: "https://qorechain.io",
  hackathonUrl: "https://build.qorechain.io",
};

/** A file or heading in the repository (docs live next to the code). */
export const repoDoc = (path: string) => `${config.repoUrl}/blob/main/${path}`;

export const explorerTx = (hash: string) => `${config.explorer}/tx/${hash}`;
export const explorerAddress = (address: string) => `${config.explorer}/address/${address}`;

/** Open this page inside the QoreX phone app's browser (QoreX has no WalletConnect). */
export const qorexDeepLink = (url: string) => `https://link.qore.network/browse?url=${encodeURIComponent(url)}`;
