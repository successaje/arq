/**
 * The Q-Day simulator's "broken" domain.
 *
 *   pnpm arq:demo-domain keygen
 *     Creates an RSA-2048 DKIM key for ARQ_DEMO_DOMAIN and prints the DNS TXT
 *     record to publish at <selector>._domainkey.<domain>. The private key goes
 *     to demo-domain/private.pem (gitignored).
 *
 *   pnpm arq:demo-domain sign --body "Salary: 40,000" --out forged.eml
 *     Signs an email as the demo domain. In the demo we PUBLISH private.pem
 *     ("Shor recovered it in 2033"), so anyone can mint DKIM-valid mail —
 *     and Arq shows that only the original was witnessed.
 *
 * Use a domain you control (e.g. a subdomain like qday.<your-domain>).
 */
import { generateKeyPairSync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dkimSign } from "mailauth";

const DOMAIN = process.env.ARQ_DEMO_DOMAIN ?? "qday.example.com";
const SELECTOR = process.env.ARQ_DEMO_SELECTOR ?? "arq2026";
const DIR = "demo-domain";

function arg(name: string, fallback?: string): string {
  const i = process.argv.indexOf(`--${name}`);
  const v = i >= 0 ? process.argv[i + 1] : fallback;
  if (v === undefined) throw new Error(`--${name} is required`);
  return v;
}

async function keygen(): Promise<void> {
  if (existsSync(`${DIR}/private.pem`)) throw new Error(`${DIR}/private.pem exists; delete it to rotate`);
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}/private.pem`, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  const p = publicKey.export({ type: "spki", format: "der" }).toString("base64");
  const record = `v=DKIM1; k=rsa; p=${p}`;
  writeFileSync(`${DIR}/public.txt`, `${SELECTOR}._domainkey.${DOMAIN} TXT "${record}"\n`);
  console.log(`Publish this TXT record:\n\n${SELECTOR}._domainkey.${DOMAIN}\n${record}\n`);
}

async function sign(): Promise<void> {
  const privateKey = readFileSync(`${DIR}/private.pem`, "utf8");
  const message = [
    `From: ${arg("from", `HR <hr@${DOMAIN}>`)}`,
    `To: ${arg("to", "you@example.org")}`,
    `Subject: ${arg("subject", "Your offer")}`,
    `Date: ${new Date(arg("date", new Date().toISOString())).toUTCString()}`,
    `Message-ID: <${Date.now()}@${DOMAIN}>`,
    "",
    arg("body"),
    "",
  ].join("\r\n");
  const options = {
    canonicalization: "relaxed/relaxed",
    algorithm: "rsa-sha256",
    signatureData: [{ signingDomain: DOMAIN, selector: SELECTOR, privateKey }],
  } as unknown as Parameters<typeof dkimSign>[1];
  const { signatures, errors } = await dkimSign(message, options);
  if (errors.length) throw new Error(JSON.stringify(errors));
  const out = arg("out", "forged.eml");
  writeFileSync(out, signatures + message);
  console.log(`Wrote ${out} (DKIM-signed as ${DOMAIN}, selector ${SELECTOR})`);
}

const cmd = process.argv[2];
const run = cmd === "keygen" ? keygen : cmd === "sign" ? sign : undefined;
if (!run) {
  console.error("Usage: pnpm arq:demo-domain keygen | sign --body <text> [--out file.eml]");
  process.exit(1);
}
await run();
