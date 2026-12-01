/**
 * Test fixtures: a throwaway sending domain whose DKIM key we control, signing
 * with mailauth (an independent implementation) so our verifier is checked
 * against someone else's signer.
 */
import { generateKeyPairSync } from "node:crypto";
import { dkimSign } from "mailauth";
import { type DkimKeyRecord, parseDkimKeyRecord } from "../src/dkim/index.js";

export type KeyKind = "rsa" | "ed25519";

export interface TestDomain {
  domain: string;
  selector: string;
  record: DkimKeyRecord;
  privatePem: string;
  algorithm: "rsa-sha256" | "ed25519-sha256";
}

export function makeDomain(kind: KeyKind = "rsa", domain = "acme-demo.test", selector = "arq2026"): TestDomain {
  if (kind === "rsa") {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const p = publicKey.export({ type: "spki", format: "der" }).toString("base64");
    return {
      domain,
      selector,
      algorithm: "rsa-sha256",
      privatePem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
      record: parseDkimKeyRecord(`v=DKIM1; k=rsa; p=${p}`),
    };
  }
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const raw = publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("base64");
  return {
    domain,
    selector,
    algorithm: "ed25519-sha256",
    privatePem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    record: parseDkimKeyRecord(`v=DKIM1; k=ed25519; p=${raw}`),
  };
}

export function message(body: string, extraHeaders: string[] = [], domain = "acme-demo.test"): string {
  return [
    `From: "HR, Acme" <hr@${domain}>`,
    "To: you@example.org",
    "Subject: Your offer letter",
    ...extraHeaders,
    "Date: Wed, 02 Dec 2026 10:00:00 +0000",
    `Message-ID: <offer-1@${domain}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "",
    body,
    "",
  ].join("\r\n");
}

export async function sign(d: TestDomain, msg: string, canonicalization = "relaxed/relaxed"): Promise<string> {
  // mailauth signs from `signatureData` at runtime; its .d.ts types a different shape.
  const options = {
    canonicalization,
    algorithm: d.algorithm,
    signTime: new Date("2026-12-02T10:00:00Z"),
    signatureData: [{ signingDomain: d.domain, selector: d.selector, privateKey: d.privatePem }],
  } as unknown as Parameters<typeof dkimSign>[1];
  const { signatures, errors } = await dkimSign(msg, options);
  if (errors.length) throw new Error(JSON.stringify(errors));
  return signatures + msg;
}

export const bytes = (s: string) => new TextEncoder().encode(s);
