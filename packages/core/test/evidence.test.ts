/**
 * The product story in one test file: a real DKIM-signed email becomes evidence,
 * and after Q-Day a forgery with the same (recovered) key still verifies under
 * DKIM but can never match a witness made before the key fell.
 */
import { describe, expect, it } from "vitest";
import { commitmentFor } from "../src/commitment.js";
import { analyzeEmail, NoDkimSignatureError } from "../src/evidence.js";
import { generateVaultSeed, saltFor } from "../src/vault.js";
import { bytes, makeDomain, message, sign } from "./fixtures.js";

const acme = makeDomain("rsa");

describe("analyzeEmail", () => {
  it("verifies, summarises and hashes a signed email without network access", async () => {
    const raw = bytes(await sign(acme, message("Remote work is approved.\r\nSalary: 140,000.")));
    const a = await analyzeEmail(raw, { key: acme.record });
    expect(a.verification.status).toBe("pass");
    expect(a.aligned).toBe(true);
    expect(a.summary.subject).toBe("Your offer letter");
    expect(a.summary.from.address).toBe("hr@acme-demo.test");
    expect(a.summary.preview).toContain("Salary: 140,000.");
    expect(a.evidence.domain).toBe("acme-demo.test");
    expect(a.evidence.dkimKeyHash).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("refuses an unsigned email with a helpful error", async () => {
    await expect(analyzeEmail(bytes(message("no signature")), { key: acme.record })).rejects.toThrow(NoDkimSignatureError);
  });

  it("Q-Day: the forgery verifies under DKIM but cannot match the witnessed original", async () => {
    const vault = generateVaultSeed();
    const original = await analyzeEmail(bytes(await sign(acme, message("Salary: 140,000."))), { key: acme.record });
    const witnessed = new Set([commitmentFor({ salt: saltFor(vault, original.signature.signature), dkimSignature: original.signature.signature })]);

    // The attacker recovered acme's RSA key (Shor) and signs a different body.
    const forgery = await analyzeEmail(bytes(await sign(acme, message("Salary: 40,000."))), { key: acme.record });
    expect(forgery.verification.status).toBe("pass"); // DKIM alone cannot tell them apart

    // Whatever salt the forger claims, the forged signature has no witness...
    for (const salt of [saltFor(vault, forgery.signature.signature), `0x${"00".repeat(32)}` as const]) {
      expect(witnessed.has(commitmentFor({ salt, dkimSignature: forgery.signature.signature }))).toBe(false);
    }
    // ...while the owner re-derives the original's commitment from vault + email alone.
    const rederived = commitmentFor({ salt: saltFor(vault, original.signature.signature), dkimSignature: original.signature.signature });
    expect(witnessed.has(rederived)).toBe(true);
  });
});
