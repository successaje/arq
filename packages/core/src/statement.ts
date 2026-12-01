/**
 * Statements Arq accounts sign with ML-DSA-87.
 *
 * MUST match contracts/src/ArqStatements.sol byte for byte. Golden vectors in
 * test/statement.test.ts and contracts/test/ArqRegistry.t.sol pin both sides.
 *
 *   witness:  arq-v1|registry=<0x>|witness=<0x>|commitment=<0x..>|dkimKey=<0x..>|selector=<0x..>|nonce=<n>
 *   vaultKey: arq-vault-v1|registry=<0x>|account=<0x>|kem=<0x sha256(key)>|nonce=<n>
 *   signed  = "qorechain-msg-v1|" + chainId + "|" + statement
 *
 * QoreX `signArbitrary(chainId, signer, statement)` signs exactly `signed`
 * (QoreSign message-signing-v1), which ArqRegistry checks with pqcVerify.
 */
import { type Hex, isAddress } from "viem";

export const WITNESS_VERSION = "arq-v1";
export const VAULT_KEY_VERSION = "arq-vault-v1";
/** QoreSign's ML-DSA message domain (MESSAGE_PQ_DOMAIN in @qorechain/qoresign). */
export const MESSAGE_DOMAIN = "qorechain-msg-v1|";

const BYTES32 = /^0x[0-9a-fA-F]{64}$/;

function bytes32(name: string, value: string): string {
  if (!BYTES32.test(value)) throw new Error(`${name} must be a 0x-prefixed 32-byte hex string`);
  return value.toLowerCase();
}

function address(name: string, value: string): string {
  if (!isAddress(value, { strict: false })) throw new Error(`${name} must be a 0x address`);
  return value.toLowerCase();
}

function nonceText(nonce: bigint | number): string {
  const n = BigInt(nonce);
  if (n < 0n) throw new Error("nonce must be non-negative");
  return n.toString(10);
}

export interface WitnessStatementInput {
  registry: Hex;
  /** The witnessing account as a 0x address (same 20 bytes as its qor1 address). */
  witness: Hex;
  commitment: Hex;
  dkimKeyHash: Hex;
  selectorHash: Hex;
  /** ArqRegistry.nonces(witness) at signing time. */
  nonce: bigint | number;
}

export function witnessStatement(i: WitnessStatementInput): string {
  return [
    WITNESS_VERSION,
    `registry=${address("registry", i.registry)}`,
    `witness=${address("witness", i.witness)}`,
    `commitment=${bytes32("commitment", i.commitment)}`,
    `dkimKey=${bytes32("dkimKeyHash", i.dkimKeyHash)}`,
    `selector=${bytes32("selectorHash", i.selectorHash)}`,
    `nonce=${nonceText(i.nonce)}`,
  ].join("|");
}

export interface VaultKeyStatementInput {
  registry: Hex;
  account: Hex;
  /** sha256 of the 1568-byte ML-KEM-1024 public key */
  keyHash: Hex;
  nonce: bigint | number;
}

export function vaultKeyStatement(i: VaultKeyStatementInput): string {
  return [
    VAULT_KEY_VERSION,
    `registry=${address("registry", i.registry)}`,
    `account=${address("account", i.account)}`,
    `kem=${bytes32("keyHash", i.keyHash)}`,
    `nonce=${nonceText(i.nonce)}`,
  ].join("|");
}

/** The exact bytes ML-DSA-87 signs (equals messagePqSignBytes(chainId, data) in QoreSign). */
export function signedBytes(chainId: string, statement: string): Uint8Array {
  if (!chainId) throw new Error("chainId is required");
  return new TextEncoder().encode(`${MESSAGE_DOMAIN}${chainId}|${statement}`);
}
