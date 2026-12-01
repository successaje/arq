/**
 * pnpm arq:demo-fixtures
 *
 * Generates the Q-Day demo shown on the landing and verify pages:
 *  - a fictional sender, northwind-labs.example (the .example TLD is reserved,
 *    so it can never be a real domain), with a fresh RSA-2048 DKIM key;
 *  - the original offer email, DKIM-signed with that key;
 *  - a forgery with a changed body, signed with the SAME key. That stands in for
 *    the day a quantum computer recovers the domain's RSA key.
 *
 * The private key is used once here and never written to disk. The public key
 * record is written next to the emails, as DNS would publish it.
 */
import { generateKeyPairSync } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dkimSign } from "mailauth";

const OUT = "apps/web/src/features/demo";
const DOMAIN = "northwind-labs.example";
const SELECTOR = "nl2026";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const record = `v=DKIM1; k=rsa; p=${publicKey.export({ type: "spki", format: "der" }).toString("base64")}`;

const headers = [
  `From: Northwind Labs People Team <people@${DOMAIN}>`,
  "To: Maya Okafor <maya.okafor@example.org>",
  "Subject: Your offer from Northwind Labs",
  "Date: Wed, 02 Dec 2026 09:14:00 +0000",
  `Message-ID: <offer-7f3a91@${DOMAIN}>`,
  "MIME-Version: 1.0",
  "Content-Type: text/plain; charset=utf-8",
];

const body = (salary: string, place: string) =>
  [
    "Hi Maya,",
    "",
    "We're delighted to offer you the role of Senior Data Engineer.",
    "",
    `Your base salary is ${salary}, and ${place}.`,
    "Your start date is 5 January 2027.",
    "",
    "Welcome aboard,",
    "Northwind Labs People Team",
  ].join("\r\n");

async function signed(text: string): Promise<string> {
  const message = [...headers, "", text, ""].join("\r\n");
  const options = {
    canonicalization: "relaxed/relaxed",
    algorithm: "rsa-sha256",
    signTime: new Date("2026-12-02T09:14:05Z"),
    signatureData: [{ signingDomain: DOMAIN, selector: SELECTOR, privateKey: privatePem }],
  } as unknown as Parameters<typeof dkimSign>[1];
  const { signatures, errors } = await dkimSign(message, options);
  if (errors.length) throw new Error(JSON.stringify(errors));
  return signatures + message;
}

writeFileSync(`${OUT}/northwind-offer.eml`, await signed(body("€84,000 a year", "the role is fully remote")));
writeFileSync(`${OUT}/northwind-offer-forged.eml`, await signed(body("€48,000 a year", "you are expected in our Rotterdam office five days a week")));
writeFileSync(`${OUT}/northwind-dkim.txt`, `${record}\n`);
console.log(`Wrote demo fixtures for ${SELECTOR}._domainkey.${DOMAIN} to ${OUT}`);
