/**
 * Every proof link and recovery code ever handed out depends on these
 * derivations staying exactly as documented in commitment.ts and vault.ts.
 * Each one is recomputed here with Node's own crypto (OpenSSL) instead of the
 * noble libraries the app ships, so a change on either side is caught.
 * (Node has no keccak256, so that one hash still comes from viem.)
 */
import { createHash, createHmac, hkdfSync } from "node:crypto";
import { type Hex, keccak256 } from "viem";
import { describe, expect, it } from "vitest";
import { commitmentFor, dkimKeyHash, selectorHash, vaultKeyHash } from "../src/commitment.js";
import { deriveVaultKey, InvalidRecoveryCodeError, recoveryCodeFromSeed, saltFor, seedFromRecoveryCode } from "../src/vault.js";

const sha256 = (data: Uint8Array | string) => createHash("sha256").update(data).digest();
const hex = (buf: Uint8Array): Hex => `0x${Buffer.from(buf).toString("hex")}`;
const hkdf = (seed: Uint8Array, info: string) => new Uint8Array(hkdfSync("sha256", seed, "arq-vault", info, 32));

const seed = new Uint8Array(32).map((_, i) => i);
const signature = new Uint8Array(256).map((_, i) => (i * 7 + 3) & 0xff);
const salt = `0x${"9d".repeat(32)}` as const;

describe("commitments", () => {
  it("are keccak256('arq-commit-v1' ‖ salt ‖ sha256(b=))", () => {
    const preimage = Buffer.concat([Buffer.from("arq-commit-v1"), Buffer.from(salt.slice(2), "hex"), sha256(signature)]);
    expect(commitmentFor({ salt, dkimSignature: signature })).toBe(keccak256(preimage));
  });

  it("refuse a salt that is not 32 bytes and an empty signature", () => {
    expect(() => commitmentFor({ salt: `0x${"9d".repeat(31)}`, dkimSignature: signature })).toThrow("salt must be 32 bytes");
    expect(() => commitmentFor({ salt, dkimSignature: new Uint8Array() })).toThrow("dkimSignature is empty");
  });
});

describe("key and selector hashes", () => {
  it("hash the DKIM key's p= bytes and the ML-KEM key with sha256", () => {
    const key = new Uint8Array(294).fill(0x30);
    expect(dkimKeyHash(key)).toBe(hex(sha256(key)));
    expect(vaultKeyHash(key)).toBe(hex(sha256(key)));
    expect(() => dkimKeyHash(new Uint8Array())).toThrow(/revoked/);
  });

  it("hash the selector's DNS name, case-, space- and trailing-dot-insensitively", () => {
    const expected = keccak256(Buffer.from("arq2026._domainkey.acme-demo.test"));
    expect(selectorHash("acme-demo.test", "arq2026")).toBe(expected);
    expect(selectorHash("ACME-Demo.TEST.", "Arq2026")).toBe(expected);
    expect(selectorHash("acme-demo.test ", " arq2026")).toBe(expected);
  });
});

describe("vault derivations", () => {
  it("salt = HMAC-SHA256(HKDF(seed, 'arq-salt-v1'), sha256(b=))", () => {
    const expected = createHmac("sha256", hkdf(seed, "arq-salt-v1")).update(sha256(signature)).digest();
    expect(saltFor(seed, signature)).toBe(hex(expected));
  });

  it("derives sub-keys with HKDF-SHA256 (salt 'arq-vault') per purpose", () => {
    for (const info of ["arq-salt-v1", "arq-vault-kem-v1"]) {
      expect(hex(deriveVaultKey(seed, info))).toBe(hex(hkdf(seed, info)));
    }
    expect(hex(deriveVaultKey(seed, "arq-salt-v1"))).not.toBe(hex(deriveVaultKey(seed, "arq-vault-kem-v1")));
  });
});

describe("recovery codes", () => {
  const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  /** An independent Crockford base32 encoder (no padding). */
  const crockford = (bytes: Uint8Array) => {
    const bits = [...bytes].map((b) => b.toString(2).padStart(8, "0")).join("");
    return (bits.padEnd(Math.ceil(bits.length / 5) * 5, "0").match(/.{5}/g) ?? []).map((c) => CROCKFORD[Number.parseInt(c, 2)]).join("");
  };

  it("are 'ARQ1' + Crockford base32 of seed ‖ sha256(seed)[0..3], in groups of four", () => {
    const body = crockford(new Uint8Array([...seed, ...sha256(seed).subarray(0, 3)]));
    expect(recoveryCodeFromSeed(seed)).toBe(["ARQ1", ...(body.match(/.{4}/g) ?? [])].join("-"));
  });

  it("keep a format pinned for good: codes written down today must always decode", () => {
    const zero = new Uint8Array(32);
    const code = "ARQ1-0000-0000-0000-0000-0000-0000-0000-0000-0000-0000-0000-0000-0006-CT3T";
    expect(recoveryCodeFromSeed(zero)).toBe(code);
    expect(seedFromRecoveryCode(code)).toEqual(zero);
  });

  it("forgive the characters people misread (O for 0, I or L for 1)", () => {
    const code = recoveryCodeFromSeed(seed);
    const [prefix, ...groups] = code.split("-");
    const misread = [prefix, ...groups.map((g) => g.replace(/0/g, "O").replace(/1/g, "l"))].join(" ");
    expect(misread).not.toBe(code);
    expect(seedFromRecoveryCode(misread)).toEqual(seed);
  });

  it("refuse other prefixes and seeds of the wrong size", () => {
    expect(() => seedFromRecoveryCode(recoveryCodeFromSeed(seed).replace("ARQ1", "ARQ2"))).toThrow(InvalidRecoveryCodeError);
    expect(() => recoveryCodeFromSeed(new Uint8Array(31))).toThrow("vault seed must be 32 bytes");
  });
});
