/**
 * The vault's ML-KEM-1024 (+ X25519) key pair, derived from the vault seed.
 * Kept apart from vault.ts so pages that only verify (no sealing) don't pull in
 * the post-quantum KEM code.
 */
import { type SealKeyPair, sealKeysFromSeed } from "@qorechain/qoreseal";
import { deriveVaultKey } from "./vault.js";

export function vaultSealKeys(seed: Uint8Array): SealKeyPair {
  return sealKeysFromSeed(deriveVaultKey(seed, "arq-vault-kem-v1"));
}
