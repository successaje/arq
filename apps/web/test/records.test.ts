/**
 * Proof links are the hand-off between the person who witnessed an email and
 * whoever checks it later, sometimes years later. These pin how they are built
 * and how pasted text is read back.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { sealedFileName } from "../src/features/records/download";
import { parseProof, proofLink } from "../src/features/records/proof";

const commitment = `0x${"2a".repeat(32)}` as const;
const salt = `0x${"9d".repeat(32)}` as const;
// Real key records use the base64 alphabet, including "+", "/" and "=".
const keyRecord = "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAx+u/Zw==";
const nothing = { commitment: undefined, salt: undefined, keyRecord: undefined };

describe("proof links", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("round-trips the commitment, the salt and the sender's key record", () => {
    vi.stubGlobal("window", { location: { origin: "https://checker.example" } });
    const link = proofLink(commitment, salt, keyRecord);
    expect(link.startsWith("https://checker.example/verify#c=")).toBe(true);
    // base64url: nothing a chat app or mail client would mangle
    expect(link.split("&k=")[1]).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(parseProof(link)).toEqual({ commitment, salt, keyRecord });
  });

  it("keeps everything in the fragment, which browsers never send to a server", () => {
    vi.stubGlobal("window", { location: { origin: "https://checker.example" } });
    const url = new URL(proofLink(commitment, salt, keyRecord));
    expect(url.search).toBe("");
    expect(url.pathname).toBe("/verify");
    expect(url.hash).toContain(`s=${salt}`);
  });

  it("reads a fragment on its own and normalises hex to lower case", () => {
    const upper = `0x${"AB".repeat(32)}`;
    expect(parseProof(`#c=${upper}&s=${upper}`)).toEqual({ ...nothing, commitment: upper.toLowerCase(), salt: upper.toLowerCase() });
  });

  it("accepts a bare salt pasted on its own, surrounding spaces included", () => {
    expect(parseProof(`  ${salt}\n`)).toEqual({ ...nothing, salt });
  });

  it("rejects values that are not 32-byte hex", () => {
    expect(parseProof("#c=0x1234&s=0xnothex")).toEqual(nothing);
    expect(parseProof(`#c=${commitment}00&s=${salt.slice(0, -2)}`)).toEqual(nothing);
    expect(parseProof("https://checker.example/verify")).toEqual(nothing);
    expect(parseProof("")).toEqual(nothing);
  });

  it("drops a damaged key record but keeps the rest of the link usable", () => {
    expect(parseProof(`#c=${commitment}&s=${salt}&k=%%%`)).toEqual({ ...nothing, commitment, salt });
  });
});

describe("sealed copy file names", () => {
  it("are readable, filesystem-safe and tied to the witness", () => {
    expect(sealedFileName("Your offer from Northwind Labs!", commitment)).toBe("your-offer-from-northwind-labs-2a2a2a.arq");
    expect(sealedFileName("../../etc/passwd", commitment)).toBe("etc-passwd-2a2a2a.arq");
  });

  it("fall back to a generic name when the subject has nothing usable", () => {
    expect(sealedFileName("", commitment)).toBe("email-2a2a2a.arq");
    expect(sealedFileName("日本語の件名", commitment)).toBe("email-2a2a2a.arq");
  });
});
