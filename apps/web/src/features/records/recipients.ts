/**
 * Resolve who a sealed copy can be sent to. A recipient needs an ML-KEM-1024 key
 * the chain vouches for, from either:
 *  1. ArqRegistry: an Arq vault key bound to the account by ML-DSA-87
 *     (publishVaultKey; full key in the VaultKeyPublished event, hash in storage), or
 *  2. QoreChain's KEM registry (MsgRegisterKEMKey, x/pqc).
 */
import { vaultKeyHash } from "@arq/core";
import { fetchKemKey } from "@qorechain/qoreseal/network";
import { bech32 } from "@scure/base";
import { getAddress, type Hex, hexToBytes, isAddress } from "viem";
import { publicClient, registryAbi, registryAddress, scanRegistryHistory } from "../../lib/chain";
import { config } from "../../lib/config";
import { evmFromBech32 } from "../wallet/qorex";

export interface ResolvedRecipient {
  input: string;
  evm: Hex;
  native: string;
  mlkemPublicKey: Uint8Array;
  source: "arq-vault" | "kem-registry";
}

export class RecipientError extends Error {
  constructor(
    public readonly input: string,
    message: string,
  ) {
    super(message);
    this.name = "RecipientError";
  }
}

function toNative(evm: Hex): string {
  const bytes = hexToBytes(evm);
  return bech32.encode("qor", bech32.toWords(bytes));
}

export function parseAccount(input: string): { evm: Hex; native: string } {
  const v = input.trim();
  if (isAddress(v, { strict: false })) {
    const evm = getAddress(v);
    return { evm, native: toNative(evm) };
  }
  if (/^qor1[0-9a-z]{38,}$/i.test(v)) {
    try {
      return { evm: evmFromBech32(v.toLowerCase()), native: v.toLowerCase() };
    } catch {
      /* fall through */
    }
  }
  throw new RecipientError(input, `"${v}" isn't a QoreChain address. Use a qor1… or 0x… address.`);
}

async function fromArqVault(evm: Hex): Promise<Uint8Array | undefined> {
  const registry = registryAddress();
  const hash = await publicClient.readContract({ address: registry, abi: registryAbi, functionName: "vaultKeyHash", args: [evm] });
  if (/^0x0+$/.test(hash)) return undefined;
  const logs = await scanRegistryHistory(
    (fromBlock, toBlock) =>
      publicClient.getContractEvents({
        address: registry,
        abi: registryAbi,
        eventName: "VaultKeyPublished",
        args: { account: evm, keyHash: hash },
        fromBlock,
        toBlock,
      }),
    { newestFirst: true, stopAtFirst: true },
  );
  const key = logs[0]?.args.mlkemPublicKey;
  if (!key) return undefined;
  const bytes = hexToBytes(key);
  return vaultKeyHash(bytes).toLowerCase() === hash.toLowerCase() ? bytes : undefined;
}

export async function resolveRecipient(input: string): Promise<ResolvedRecipient> {
  const { evm, native } = parseAccount(input);
  const vaultKey = await fromArqVault(evm).catch(() => undefined);
  if (vaultKey) return { input, evm, native, mlkemPublicKey: vaultKey, source: "arq-vault" };
  const kem = await fetchKemKey({ rest: config.rest, address: native }).catch(() => undefined);
  if (kem?.registered && kem.publicKey) return { input, evm, native, mlkemPublicKey: kem.publicKey, source: "kem-registry" };
  throw new RecipientError(input, `${native.slice(0, 12)}… hasn't published an encryption key yet. Ask them to open Arq → Settings → Publish my vault key.`);
}
