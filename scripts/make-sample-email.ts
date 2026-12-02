/**
 * pnpm arq:sample-email [out.eml]
 *
 * A fresh Northwind Labs email to witness in a live demo, with its own DKIM key
 * under a new selector. Like the Q-Day fixtures, Northwind is fictional
 * (.example is reserved, so DNS can never answer for it), the private key is used
 * once here and never written to disk, and the public key record ships with Arq
 * (apps/web/src/features/demo/northwind-dkim-<selector>.txt, picked up by
 * sampleKeys.ts) the way DNS would publish it.
 *
 * Each run writes a new key under a new selector, so every sample can be
 * witnessed once.
 */
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { dkimSign } from "mailauth";

const DEMO_DIR = "apps/web/src/features/demo";
const DOMAIN = "northwind-labs.example";
const SELECTOR = `nl${randomBytes(3).toString("hex")}`;
const out = process.argv[2] ?? `.arq/northwind-${SELECTOR}.eml`;

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const record = `v=DKIM1; k=rsa; p=${publicKey.export({ type: "spki", format: "der" }).toString("base64")}`;

const now = new Date();
const message = [
  `From: Northwind Labs People Team <people@${DOMAIN}>`,
  "To: Maya Okafor <maya.okafor@example.org>",
  "Subject: Your signing bonus",
  `Date: ${now.toUTCString().replace("GMT", "+0000")}`,
  `Message-ID: <bonus-${SELECTOR}@${DOMAIN}>`,
  "MIME-Version: 1.0",
  "Content-Type: text/plain; charset=utf-8",
  "",
  [
    "Hi Maya,",
    "",
    "Following our call: we're adding a signing bonus of €5,000 to your offer,",
    "paid with your first salary in January.",
    "",
    "Everything else in your offer stays the same.",
    "",
    "Northwind Labs People Team",
  ].join("\r\n"),
  "",
].join("\r\n");

const options = {
  canonicalization: "relaxed/relaxed",
  algorithm: "rsa-sha256",
  signTime: now,
  signatureData: [{ signingDomain: DOMAIN, selector: SELECTOR, privateKey: privatePem }],
} as unknown as Parameters<typeof dkimSign>[1];
const { signatures, errors } = await dkimSign(message, options);
if (errors.length) throw new Error(JSON.stringify(errors));

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, signatures + message);
writeFileSync(`${DEMO_DIR}/northwind-dkim-${SELECTOR}.txt`, `${record}\n`);
console.log(`Wrote ${out}, signed by ${SELECTOR}._domainkey.${DOMAIN}`);
