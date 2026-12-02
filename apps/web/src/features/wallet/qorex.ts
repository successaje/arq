/**
 * QoreX, the official QoreChain wallet, injects `window.qorex`:
 *  - `native`: Keplr-style provider for the native lane (enable, getKey,
 *    signArbitrary, signAndBroadcast, capabilities). NOT a Keplr drop-in.
 *  - `evm`: an EIP-1193 provider (also announced over EIP-6963, rdns network.qore.qorex).
 * QoreX never sets window.keplr/window.ethereum and has no WalletConnect; on a
 * phone, dApps open inside the QoreX browser via a deep link (lib/config).
 *
 * Typed locally: @qorechain/qorex-types 0.1.0 still types signArbitrary as
 * unsupported, while QoreX app 1.2.6 / extension 0.4.6 ship it.
 */
import type { MessageSignature } from "@qorechain/qoresign";
import { bech32 } from "@scure/base";
import { bytesToHex, type EIP1193Provider, getAddress, type Hex } from "viem";

export interface QorexKey {
  name?: string;
  bech32Address: string;
  /** "secp256k1" for a QoreChain (coin 118) account, "ethsecp256k1" for an Ethereum-style (coin 60) one. */
  algo?: string;
}

export interface QorexNative {
  capabilities?: readonly string[];
  enable(chainId: string): Promise<unknown>;
  getKey(chainId: string): Promise<QorexKey>;
  signArbitrary(chainId: string, signer: string, data: string | Uint8Array): Promise<MessageSignature>;
}

declare global {
  interface Window {
    qorex?: { native?: QorexNative; evm?: EIP1193Provider };
  }
}

export function getQorex(): { native: QorexNative; evm: EIP1193Provider } | undefined {
  const q = typeof window !== "undefined" ? window.qorex : undefined;
  return q?.native && q.evm ? { native: q.native, evm: q.evm } : undefined;
}

/** Extensions inject after the page starts; wait briefly before declaring QoreX missing. */
export async function waitForQorex(timeoutMs = 1500): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (getQorex()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return !!getQorex();
}

/** qor1… and 0x… are two encodings of the same 20 bytes. */
export function evmFromBech32(address: string): Hex {
  const { words } = bech32.decode(address as `${string}1${string}`);
  return getAddress(bytesToHex(new Uint8Array(bech32.fromWords(words))));
}

export class SignArbitraryUnsupportedError extends Error {
  constructor() {
    super("Your QoreX version can't sign messages yet. Update QoreX (app 1.2.6 or extension 0.4.6 and later).");
    this.name = "SignArbitraryUnsupportedError";
  }
}

/** QoreX is on another network. A site can't switch it: the user does, in QoreX. */
export class WrongNetworkError extends Error {
  constructor(current?: string) {
    super(`wrong network: QoreX is on chain ${current ?? "unknown"}, not the QoreChain testnet`);
    this.name = "WrongNetworkError";
  }
}

/** Only Ethereum-style (coin 60) accounts can send on QoreChain's EVM lane, where the registry lives. */
export class EvmAccountRequiredError extends Error {
  constructor() {
    super("The selected QoreX account uses the QoreChain (coin 118) key and cannot send on QoreChain's EVM lane.");
    this.name = "EvmAccountRequiredError";
  }
}

export class AccountMismatchError extends Error {
  constructor() {
    super("QoreX returned different accounts for its native and EVM providers.");
    this.name = "AccountMismatchError";
  }
}

export class MissingPqSignatureError extends Error {
  constructor() {
    super("QoreX returned a signature without the ML-DSA-87 part. Your account's post-quantum key may not be registered.");
    this.name = "MissingPqSignatureError";
  }
}

/** ML-DSA-87 (+ ADR-36) signature over "qorechain-msg-v1|" + chainId + "|" + statement. */
export async function signStatement(chainId: string, signer: string, statement: string): Promise<MessageSignature> {
  const q = getQorex();
  if (!q) throw new Error("QoreX is not available.");
  if (q.native.capabilities && !q.native.capabilities.includes("signArbitrary")) throw new SignArbitraryUnsupportedError();
  const sig = await q.native.signArbitrary(chainId, signer, statement);
  if (!sig?.pq?.signature) throw new MissingPqSignatureError();
  return sig;
}
