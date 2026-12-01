/**
 * Hashes that go on chain.
 *
 * Arq witnesses the DKIM *signature* (the `b=` bytes), not the raw .eml file.
 * `b=` signs the selected headers plus the body hash, so it identifies the email
 * exactly, survives re-exports that change line endings, and a post-Q-Day
 * forgery needs a NEW one, which was never witnessed.
 *
 *   commitment   = keccak256("arq-commit-v1" ‖ salt[32] ‖ sha256(b= bytes))
 *   dkimKeyHash  = sha256(decoded p= of the DNS key record)
 *   selectorHash = keccak256(lowercase("<selector>._domainkey.<domain>"))
 *
 * The salt (derived from the owner's vault, see vault.ts) stops the sender, who
 * also holds the email, from testing whether the recipient witnessed it.
 */
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, concat, type Hex, hexToBytes, keccak256, stringToBytes } from "viem";

export const COMMITMENT_DOMAIN = "arq-commit-v1";

export function commitmentFor(args: { salt: Hex; dkimSignature: Uint8Array }): Hex {
  const salt = hexToBytes(args.salt);
  if (salt.length !== 32) throw new Error("salt must be 32 bytes");
  if (args.dkimSignature.length === 0) throw new Error("dkimSignature is empty");
  return keccak256(concat([stringToBytes(COMMITMENT_DOMAIN), salt, sha256(args.dkimSignature)]));
}

/** Hash of a DKIM public key exactly as published in DNS (the decoded `p=` tag). */
export function dkimKeyHash(publicKey: Uint8Array): Hex {
  if (publicKey.length === 0) throw new Error("DKIM public key is empty (the key was revoked)");
  return bytesToHex(sha256(publicKey));
}

export function selectorHash(domain: string, selector: string): Hex {
  const name = `${selector}._domainkey.${domain}`.trim().toLowerCase().replace(/\.$/, "");
  return keccak256(stringToBytes(name));
}

/** sha256 of an ML-KEM-1024 public key, as ArqRegistry stores it. */
export function vaultKeyHash(mlkemPublicKey: Uint8Array): Hex {
  return bytesToHex(sha256(mlkemPublicKey));
}

export function randomBytes32(): Hex {
  const out = new Uint8Array(32);
  globalThis.crypto.getRandomValues(out);
  return bytesToHex(out);
}
