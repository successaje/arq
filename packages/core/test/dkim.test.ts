import { describe, expect, it } from "vitest";
import { bytesToBinary } from "../src/bytes.js";
import {
  emptySignatureValue,
  extractDkimSignatures,
  fromDomain,
  parseDkimKeyRecord,
  pickAlignedSignature,
  verifyDkim,
} from "../src/dkim/index.js";
import { bytes, makeDomain, message, sign } from "./fixtures.js";

const rsa = makeDomain("rsa");
const ed = makeDomain("ed25519", "ed-demo.test", "ed1");

async function check(raw: string, d = rsa) {
  const binary = bytesToBinary(bytes(raw));
  const sig = extractDkimSignatures(binary).find((s) => s.domain === d.domain)!;
  return verifyDkim(binary, sig, d.record);
}

describe("DKIM verification against mailauth-signed mail", () => {
  for (const canon of ["relaxed/relaxed", "simple/simple", "relaxed/simple", "simple/relaxed"]) {
    it(`passes ${canon}`, async () => {
      const raw = await sign(rsa, message("Remote work is approved.\r\nSalary: 140,000.   \r\n\r\n\r\n"), canon);
      expect((await check(raw)).status).toBe("pass");
    });
  }

  it("passes ed25519-sha256 (RFC 8463)", async () => {
    const raw = await sign(ed, message("Signed with Ed25519.", [], ed.domain));
    expect((await check(raw, ed)).status).toBe("pass");
  });

  it("passes when the file was saved with bare LF line endings", async () => {
    const raw = (await sign(rsa, message("Line one\r\nLine two"))).replace(/\r\n/g, "\n");
    expect((await check(raw)).status).toBe("pass");
  });

  it("passes with UTF-8 and folded headers", async () => {
    const raw = await sign(
      rsa,
      message("Grüße, Zoë — 140.000 €", ["X-Note: a header that is\r\n\tfolded over\r\n  two lines"]),
    );
    expect((await check(raw)).status).toBe("pass");
  });

  it("fails when the body is changed, and says why", async () => {
    const raw = (await sign(rsa, message("Salary: 140,000."))).replace("140,000", "40,000");
    const v = await check(raw);
    expect(v.status).toBe("fail");
    expect(v.bodyHashMatches).toBe(false);
  });

  it("fails when a signed header is changed", async () => {
    const raw = (await sign(rsa, message("Salary: 140,000."))).replace("Your offer letter", "Your rejection letter");
    const v = await check(raw);
    expect(v.status).toBe("fail");
    expect(v.bodyHashMatches).toBe(true);
  });

  it("fails under a different key (the attacker's own key)", async () => {
    const raw = await sign(makeDomain("rsa"), message("Salary: 140,000."));
    expect((await check(raw)).status).toBe("fail");
  });

  it("fails for a revoked key (empty p=)", async () => {
    const raw = await sign(rsa, message("x"));
    const binary = bytesToBinary(bytes(raw));
    const sig = extractDkimSignatures(binary)[0]!;
    const v = await verifyDkim(binary, sig, parseDkimKeyRecord("v=DKIM1; k=rsa; p="));
    expect(v.status).toBe("fail");
    expect(v.reason).toMatch(/revoked/);
  });
});

describe("DKIM parsing", () => {
  it("prefers the signature aligned with the From domain", async () => {
    const provider = makeDomain("rsa", "mailer-provider.test", "k1");
    const twice = await sign(provider, await sign(rsa, message("hi")));
    const binary = bytesToBinary(bytes(twice));
    const sigs = extractDkimSignatures(binary);
    expect(sigs.map((s) => s.domain).sort()).toEqual(["acme-demo.test", "mailer-provider.test"]);
    expect(fromDomain(binary)).toBe("acme-demo.test");
    expect(pickAlignedSignature(sigs, fromDomain(binary))?.domain).toBe("acme-demo.test");
  });

  it("empties b= but never bh=", () => {
    const raw = "DKIM-Signature: v=1; bh=AAAA; h=from;\r\n\tb=SIGNATURE\r\n\t MORE";
    expect(emptySignatureValue(raw)).toBe("DKIM-Signature: v=1; bh=AAAA; h=from;\r\n\tb=");
  });

  it("skips malformed DKIM-Signature headers instead of throwing", () => {
    const binary = "DKIM-Signature: v=1; d=x.test\r\nFrom: a@x.test\r\n\r\nbody";
    expect(extractDkimSignatures(binary)).toEqual([]);
  });
});
