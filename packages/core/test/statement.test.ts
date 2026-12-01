import { messagePqSignBytes } from "@qorechain/qoresign";
import { describe, expect, it } from "vitest";
import { signedBytes, vaultKeyStatement, witnessStatement } from "../src/statement.js";

const REGISTRY = "0x0000000000000000000000000000000000000A9C";
const WITNESS = "0x00000000000000000000000000000000000A11cE";
const decode = (b: Uint8Array) => new TextDecoder().decode(b);

describe("statements", () => {
  // Same golden vector as contracts/test/ArqRegistry.t.sol::test_WitnessStatementGoldenVector
  it("witness statement matches the Solidity golden vector", () => {
    const s = witnessStatement({
      registry: REGISTRY,
      witness: WITNESS,
      commitment: `0x${"11".repeat(32)}`,
      dkimKeyHash: `0x${"22".repeat(32)}`,
      selectorHash: `0x${"33".repeat(32)}`,
      nonce: 7n,
    });
    expect(decode(signedBytes("qorechain-diana", s))).toBe(
      "qorechain-msg-v1|qorechain-diana|arq-v1|registry=0x0000000000000000000000000000000000000a9c" +
        "|witness=0x00000000000000000000000000000000000a11ce" +
        `|commitment=0x${"11".repeat(32)}|dkimKey=0x${"22".repeat(32)}|selector=0x${"33".repeat(32)}|nonce=7`,
    );
  });

  // Same golden vector as contracts/test/ArqRegistry.t.sol::test_VaultKeyStatementGoldenVector
  it("vault-key statement matches the Solidity golden vector", () => {
    const s = vaultKeyStatement({ registry: REGISTRY, account: WITNESS, keyHash: `0x${"44".repeat(32)}`, nonce: 0 });
    expect(decode(signedBytes("qorechain-diana", s))).toBe(
      "qorechain-msg-v1|qorechain-diana|arq-vault-v1|registry=0x0000000000000000000000000000000000000a9c" +
        `|account=0x00000000000000000000000000000000000a11ce|kem=0x${"44".repeat(32)}|nonce=0`,
    );
  });

  it("signs exactly the bytes QoreX/QoreSign sign for signArbitrary", () => {
    const s = vaultKeyStatement({ registry: REGISTRY, account: WITNESS, keyHash: `0x${"44".repeat(32)}`, nonce: 3 });
    expect(signedBytes("qorechain-diana", s)).toEqual(messagePqSignBytes("qorechain-diana", s));
  });

  it("rejects malformed values and stays within QoreX's 4096-byte limit", () => {
    expect(() =>
      witnessStatement({
        registry: REGISTRY,
        witness: WITNESS,
        commitment: "0x1234",
        dkimKeyHash: `0x${"22".repeat(32)}`,
        selectorHash: `0x${"33".repeat(32)}`,
        nonce: 0,
      }),
    ).toThrow(/commitment/);
    const long = witnessStatement({
      registry: REGISTRY,
      witness: WITNESS,
      commitment: `0x${"ab".repeat(32)}`,
      dkimKeyHash: `0x${"cd".repeat(32)}`,
      selectorHash: `0x${"ef".repeat(32)}`,
      nonce: 2n ** 64n,
    });
    expect(new TextEncoder().encode(long).length).toBeLessThan(4096);
  });
});
