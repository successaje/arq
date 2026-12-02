import { generateSealKeys } from "@qorechain/qoreseal";
import { describe, expect, it } from "vitest";
import { commitmentFor } from "../src/commitment.js";
import { type ArqBundleV1 } from "../src/receipt.js";
import { InvalidSealedFileError, NotARecipientError, openSealedFile, parseSealedFile, sealBundle } from "../src/seal.js";
import {
  generateVaultSeed,
  InvalidRecoveryCodeError,
  recoveryCodeFromSeed,
  saltFor,
  seedFromRecoveryCode,
} from "../src/vault.js";
import { vaultSealKeys } from "../src/vault-keys.js";

describe("vault", () => {
  it("round-trips a recovery code, case- and dash-insensitively", () => {
    const seed = generateVaultSeed();
    const code = recoveryCodeFromSeed(seed);
    expect(code).toMatch(/^ARQ1(-[0-9A-Z]{4}){14}$/);
    expect(seedFromRecoveryCode(code)).toEqual(seed);
    expect(seedFromRecoveryCode(code.toLowerCase().replace(/-/g, " "))).toEqual(seed);
  });

  it("catches a typo with the checksum", () => {
    const code = recoveryCodeFromSeed(generateVaultSeed());
    const last = code.at(-1)!;
    const typo = code.slice(0, -1) + (last === "A" ? "B" : "A");
    expect(() => seedFromRecoveryCode(typo)).toThrow(InvalidRecoveryCodeError);
    expect(() => seedFromRecoveryCode("ARQ1-NOPE")).toThrow(InvalidRecoveryCodeError);
  });

  it("derives the same salt and keys from the same seed, different ones per email", () => {
    const seed = generateVaultSeed();
    const sigA = new Uint8Array([1, 2, 3]);
    const sigB = new Uint8Array([1, 2, 4]);
    expect(saltFor(seed, sigA)).toBe(saltFor(seed.slice(), sigA));
    expect(saltFor(seed, sigA)).not.toBe(saltFor(seed, sigB));
    expect(saltFor(seed, sigA)).not.toBe(saltFor(generateVaultSeed(), sigA));
    expect(vaultSealKeys(seed).mlkemPublicKey).toEqual(vaultSealKeys(seed.slice()).mlkemPublicKey);
    expect(vaultSealKeys(seed).mlkemPublicKey.length).toBe(1568);
  });
});

describe("sealed copies", () => {
  const owner = vaultSealKeys(generateVaultSeed());
  const lawyer = generateSealKeys();
  const stranger = generateSealKeys();
  const salt = `0x${"07".repeat(32)}` as const;
  const bundle: ArqBundleV1 = {
    kind: "arq-bundle",
    version: 1,
    chainId: "qorechain-diana",
    registry: "0x0000000000000000000000000000000000000a9c",
    commitment: commitmentFor({ salt, dkimSignature: new Uint8Array([9, 9, 9]) }),
    salt,
    emlBase64: btoa("From: hr@acme.test\r\n\r\nhello"),
    evidence: {
      domain: "acme.test",
      selector: "s1",
      algorithm: "rsa-sha256",
      selectorHash: `0x${"01".repeat(32)}`,
      dkimKeyHash: `0x${"02".repeat(32)}`,
    },
    dkimKeyRecord: "v=DKIM1; k=rsa; p=AAAA",
    subject: "Your offer letter",
    witnessedBy: "0x00000000000000000000000000000000000a11ce",
  };

  it("opens for every recipient and nobody else", () => {
    const file = parseSealedFile(JSON.stringify(sealBundle(bundle, [owner, lawyer])));
    expect(openSealedFile(file, owner)).toEqual(bundle);
    expect(openSealedFile(file, lawyer).salt).toBe(salt);
    expect(() => openSealedFile(file, stranger)).toThrow(NotARecipientError);
  });

  it("is bound to its witness record", () => {
    const file = sealBundle(bundle, [owner]);
    const moved = { ...file, commitment: `0x${"ff".repeat(32)}` as const };
    expect(() => openSealedFile(moved, owner)).toThrow();
  });

  it("rejects files that are not Arq sealed copies", () => {
    expect(() => parseSealedFile("hello")).toThrow(InvalidSealedFileError);
    expect(() => parseSealedFile(JSON.stringify({ kind: "something" }))).toThrow(InvalidSealedFileError);
  });
});
