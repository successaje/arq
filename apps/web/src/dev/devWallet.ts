/**
 * DEVELOPMENT ONLY. Never bundled in production builds (see main.tsx).
 *
 * A stand-in for the QoreX browser extension, so the full flow can be exercised
 * against the real diana testnet from a dev server, by people and by automation.
 * It implements the subset of window.qorex Arq uses, with the same primitives
 * QoreX uses: QoreSign message signing (ML-DSA-87 + ADR-36) and the canonical
 * ML-DSA key derivation from the mnemonic.
 *
 * Enable with VITE_DEV_WALLET_MNEMONIC in apps/web/.env.local (gitignored), using
 * a TESTNET-ONLY account whose ML-DSA key is registered and which has an EVM
 * window open (pnpm --filter @arq/contracts window open).
 */
import { classicalKeyFromPrivate, signMessage } from "@qorechain/qoresign";
import { deriveUnifiedAccount } from "@qorechain/sdk";
import { createWalletClient, type EIP1193Provider, type Hex, hexToBytes, http, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { publicClient, qorechain } from "../lib/chain";
import { config } from "../lib/config";

export async function installDevWallet(mnemonic: string): Promise<void> {
  const acc = await deriveUnifiedAccount(mnemonic.trim(), 0);
  const evmAccount = privateKeyToAccount(acc.privateKey as Hex);
  const wallet = createWalletClient({ account: evmAccount, chain: qorechain, transport: http(config.evmRpc) });
  const classicalKey = classicalKeyFromPrivate(hexToBytes(acc.privateKey as Hex), "eth_secp256k1");

  const evm = {
    async request({ method, params }: { method: string; params?: unknown[] }) {
      switch (method) {
        case "eth_requestAccounts":
        case "eth_accounts":
          return [evmAccount.address];
        case "eth_chainId":
          return toHex(config.evmChainId);
        case "wallet_switchEthereumChain":
          return null;
        case "eth_sendTransaction": {
          const tx = (params?.[0] ?? {}) as { to?: Hex; data?: Hex; value?: Hex; gas?: Hex };
          console.info("[arq dev wallet] sending", tx.to, tx.data?.slice(0, 10));
          return wallet.sendTransaction({
            to: tx.to,
            data: tx.data,
            value: tx.value ? BigInt(tx.value) : undefined,
            gas: tx.gas ? BigInt(tx.gas) : undefined,
          });
        }
        default:
          return publicClient.request({ method, params } as never);
      }
    },
    on() {},
    removeListener() {},
  } as unknown as EIP1193Provider;

  window.qorex = {
    native: {
      capabilities: ["signArbitrary"],
      async enable() {},
      async getKey() {
        return { name: "Dev wallet", bech32Address: acc.cosmos, algo: "ethsecp256k1" };
      },
      async signArbitrary(chainId: string, signer: string, data: string | Uint8Array) {
        console.info("[arq dev wallet] signing statement", typeof data === "string" ? data.slice(0, 60) : "(bytes)");
        return signMessage({ chainId, signer, data, classicalKey, pqKey: { secretKey: acc.pqc.secretKey } });
      },
    },
    evm,
  };
  console.info(`[arq dev wallet] active for ${acc.cosmos}. Development only.`);
}
