/**
 * The Arq vault: one 32-byte secret per user, saved as a recovery code.
 *
 *   kem keys = QoreSeal sealKeysFromSeed(HKDF(seed, "arq-vault-kem-v1"))   (ML-KEM-1024 + X25519)
 *   salt(e)  = HMAC-SHA256(HKDF(seed, "arq-salt-v1"), sha256(DKIM b= of e))
 *
 * Why a vault of its own: QoreX cannot (yet) register KEM keys from a website and
 * does not expose decryption, so Arq holds an ML-KEM key the user can recover from
 * a code, the same pattern as QoreChain's QRC1 PQC recovery codes. The public half
 * is bound to the account on chain by an ML-DSA-87 signature (publishVaultKey).
 *
 * Deriving the salt (instead of storing a random one) means the vault plus the
 * email always re-derive the proof, even on a new device.
 */
import { type SealKeyPair, sealKeysFromSeed } from "@qorechain/qoreseal";
import { hkdf } from "@noble/hashes/hkdf.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { base32crockford } from "@scure/base";
import { bytesToHex, type Hex } from "viem";

export const RECOVERY_CODE_PREFIX = "ARQ1";
const SEED_LENGTH = 32;
const CHECKSUM_LENGTH = 3;

export class InvalidRecoveryCodeError extends Error {
  constructor(message = "That recovery code is not valid. Check for a typo.") {
    super(message);
    this.name = "InvalidRecoveryCodeError";
  }
}

export function generateVaultSeed(): Uint8Array {
  const seed = new Uint8Array(SEED_LENGTH);
  globalThis.crypto.getRandomValues(seed);
  return seed;
}

/** ARQ1-XXXXX-XXXXX-… : Crockford base32 of seed ‖ sha256(seed)[0..3]. */
export function recoveryCodeFromSeed(seed: Uint8Array): string {
  if (seed.length !== SEED_LENGTH) throw new Error("vault seed must be 32 bytes");
  const payload = new Uint8Array([...seed, ...sha256(seed).subarray(0, CHECKSUM_LENGTH)]);
  const body = base32crockford.encode(payload);
  return [RECOVERY_CODE_PREFIX, ...(body.match(/.{1,5}/g) ?? [])].join("-");
}

export function seedFromRecoveryCode(code: string): Uint8Array {
  const clean = code.trim().toUpperCase().replace(/[\s-]+/g, "");
  if (!clean.startsWith(RECOVERY_CODE_PREFIX)) throw new InvalidRecoveryCodeError();
  let payload: Uint8Array;
  try {
    // Crockford base32 treats O as 0 and I/L as 1; normalise before decoding.
    payload = base32crockford.decode(clean.slice(RECOVERY_CODE_PREFIX.length).replace(/O/g, "0").replace(/[IL]/g, "1"));
  } catch {
    throw new InvalidRecoveryCodeError();
  }
  if (payload.length !== SEED_LENGTH + CHECKSUM_LENGTH) throw new InvalidRecoveryCodeError();
  const seed = payload.subarray(0, SEED_LENGTH);
  const check = sha256(seed).subarray(0, CHECKSUM_LENGTH);
  if (!check.every((b, i) => b === payload[SEED_LENGTH + i])) throw new InvalidRecoveryCodeError();
  return seed.slice();
}

function derive(seed: Uint8Array, info: string): Uint8Array {
  return hkdf(sha256, seed, new TextEncoder().encode("arq-vault"), new TextEncoder().encode(info), 32);
}

export function vaultSealKeys(seed: Uint8Array): SealKeyPair {
  return sealKeysFromSeed(derive(seed, "arq-vault-kem-v1"));
}

export function saltFor(seed: Uint8Array, dkimSignature: Uint8Array): Hex {
  return bytesToHex(hmac(sha256, derive(seed, "arq-salt-v1"), sha256(dkimSignature)));
}
