/**
 * Writes to ArqRegistry through QoreX. Each write is: read nonce → build the
 * canonical statement → QoreX signs it with ML-DSA-87 → pre-check both layers
 * against the chain → send the EVM transaction → wait for the block.
 *
 * The EVM transaction itself is classical (secp256k1) and needs an open EVM window
 * in QoreX; what makes it safe is the ML-DSA-87 signature the contract verifies.
 */
import { base64ToBytes, vaultKeyHash, vaultKeyStatement, witnessStatement } from "@arq/core";
import { verifyMessageWithChain } from "@qorechain/qoresign/network";
import { bytesToHex, createWalletClient, custom, type Hex } from "viem";
import { publicClient, qorechain, registryAbi, registryAddress } from "../../lib/chain";
import { config } from "../../lib/config";
import type { Account } from "./WalletProvider";
import { getQorex, signStatement } from "./qorex";

export type WriteStage = "preparing" | "signing" | "checking" | "submitting" | "confirming";

export interface WriteResult {
  txHash: Hex;
  blockNumber: bigint;
  /** unix seconds */
  timestamp: bigint;
  nonce: bigint;
}

export class PossessionNotProvenError extends Error {
  constructor() {
    super("PqcKeyNotUsable: key registered without proof of possession");
    this.name = "PqcKeyNotUsable";
  }
}

async function signAndCheck(account: Account, statement: string, onSigned?: () => void): Promise<Hex> {
  const sig = await signStatement(config.chainId, account.native, statement);
  onSigned?.();
  const { possessionProven } = await verifyMessageWithChain({
    rest: config.rest,
    chainId: config.chainId,
    signer: account.native,
    data: statement,
    signature: sig,
  });
  if (!possessionProven) throw new PossessionNotProvenError();
  return bytesToHex(base64ToBytes(sig.pq!.signature));
}

async function send(account: Account, functionName: "witness" | "publishVaultKey", args: readonly unknown[]): Promise<Hex> {
  const q = getQorex();
  if (!q) throw new Error("QoreX is not available.");
  const wallet = createWalletClient({ chain: qorechain, transport: custom(q.evm) });
  // Simulate first: contract reverts (e.g. AlreadyWitnessed) surface before QoreX asks to sign.
  const { request } = await publicClient.simulateContract({
    account: account.evm,
    address: registryAddress(),
    abi: registryAbi,
    functionName,
    args: args as never,
  });
  return wallet.writeContract(request);
}

async function confirm(txHash: Hex, nonce: bigint): Promise<WriteResult> {
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash, timeout: 90_000 });
  if (receipt.status !== "success") throw new Error(`The transaction was reverted (${txHash}).`);
  const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
  return { txHash, blockNumber: receipt.blockNumber, timestamp: block.timestamp, nonce };
}

async function readNonce(account: Account): Promise<bigint> {
  return publicClient.readContract({ address: registryAddress(), abi: registryAbi, functionName: "nonces", args: [account.evm] });
}

export async function writeWitness(
  account: Account,
  input: { commitment: Hex; dkimKeyHash: Hex; selectorHash: Hex },
  onStage: (s: WriteStage) => void,
): Promise<WriteResult> {
  onStage("preparing");
  const nonce = await readNonce(account);
  const statement = witnessStatement({ registry: registryAddress(), witness: account.evm, nonce, ...input });
  onStage("signing");
  const signature = await signAndCheck(account, statement, () => onStage("checking"));
  onStage("submitting");
  const txHash = await send(account, "witness", [input.commitment, input.dkimKeyHash, input.selectorHash, signature]);
  onStage("confirming");
  return confirm(txHash, nonce);
}

export async function writeVaultKey(account: Account, mlkemPublicKey: Uint8Array, onStage: (s: WriteStage) => void): Promise<WriteResult> {
  onStage("preparing");
  const nonce = await readNonce(account);
  const statement = vaultKeyStatement({ registry: registryAddress(), account: account.evm, keyHash: vaultKeyHash(mlkemPublicKey), nonce });
  onStage("signing");
  const signature = await signAndCheck(account, statement, () => onStage("checking"));
  onStage("submitting");
  const txHash = await send(account, "publishVaultKey", [bytesToHex(mlkemPublicKey), signature]);
  onStage("confirming");
  return confirm(txHash, nonce);
}

export async function readPublishedVaultKeyHash(evm: Hex): Promise<Hex> {
  return publicClient.readContract({ address: registryAddress(), abi: registryAbi, functionName: "vaultKeyHash", args: [evm] });
}
