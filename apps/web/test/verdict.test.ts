/**
 * The checker's trust rules. A verdict is "authentic" only when all three
 * checks hold and the witness is no newer than the verifier's own cutoff;
 * every other combination must say exactly what failed.
 */
import { describe, expect, it } from "vitest";
import { type EvidenceCheck, verdictFor } from "../src/features/verify/checkEvidence";

/** The public demo witness on diana: block 11123832, 2026-12-02 03:17:22 UTC. */
const WITNESSED_AT = BigInt(Date.parse("2026-12-02T03:17:22Z") / 1000);
const at = (iso: string) => Date.parse(iso);

function check(overrides: Partial<EvidenceCheck> = {}): EvidenceCheck {
  return {
    email: {} as EvidenceCheck["email"],
    commitment: `0x${"2a".repeat(32)}`,
    dkimValid: true,
    witness: {
      found: true,
      witness: "0x0cb66f9bb7f5acf3aab10dd2544b60203bf739f6",
      blockNumber: 11123832n,
      timestamp: WITNESSED_AT,
      dkimKeyHash: `0x${"78".repeat(32)}`,
      selectorHash: `0x${"57".repeat(32)}`,
    },
    keyMatches: true,
    ...overrides,
  };
}

const notFound = { ...check().witness!, found: false, witness: "0x0000000000000000000000000000000000000000" as const };

describe("verdictFor", () => {
  it("is authentic when the witness is no newer than the cutoff", () => {
    expect(verdictFor(check(), at("2026-12-31T23:59:59Z"))).toBe("authentic");
    // The cutoff second itself still counts, as in ArqRegistry.isWitnessedBefore.
    expect(verdictFor(check(), Number(WITNESSED_AT) * 1000)).toBe("authentic");
  });

  it("refuses a witness made after the verifier's cutoff", () => {
    expect(verdictFor(check(), Number(WITNESSED_AT) * 1000 - 1000)).toBe("after-cutoff");
    expect(verdictFor(check(), at("2026-11-30T00:00:00Z"))).toBe("after-cutoff");
  });

  it("never trusts an invalid DKIM signature, even with a matching witness", () => {
    expect(verdictFor(check({ dkimValid: false }), at("2026-12-31T00:00:00Z"))).toBe("invalid");
  });

  it("reports an unreachable chain as unknown, never as a missing witness", () => {
    const offline = check({ witness: undefined, keyMatches: false, chainError: new Error("Failed to fetch") });
    expect(verdictFor(offline, at("2026-12-31T00:00:00Z"))).toBe("unknown");
  });

  it("reports an email nobody witnessed", () => {
    expect(verdictFor(check({ witness: notFound, keyMatches: false }), at("2026-12-31T00:00:00Z"))).toBe("not-witnessed");
  });

  it("flags a witness that recorded a different DKIM key or selector", () => {
    expect(verdictFor(check({ keyMatches: false }), at("2026-12-31T00:00:00Z"))).toBe("mismatch");
  });
});
