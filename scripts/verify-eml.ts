/**
 * pnpm arq:verify-eml path/to/message.eml
 *
 * Runs the same pipeline as the web app (@arq/core analyzeEmail): picks the
 * sender's DKIM signature, fetches its key over DNS-over-HTTPS and verifies it.
 * Nothing leaves your machine except the DNS lookup.
 */
import { readFileSync } from "node:fs";
import { analyzeEmail } from "@arq/core";

const file = process.argv[2];
if (!file) {
  console.error("Usage: pnpm arq:verify-eml <message.eml>");
  process.exit(1);
}

const a = await analyzeEmail(new Uint8Array(readFileSync(file)));
console.log(
  JSON.stringify(
    {
      dkim: a.verification.status,
      reason: a.verification.reason,
      signedBy: a.evidence.domain,
      selector: a.evidence.selector,
      alignedWithFrom: a.aligned,
      algorithm: a.evidence.algorithm,
      dkimKeyHash: a.evidence.dkimKeyHash,
      subject: a.summary.subject,
      from: a.summary.from,
      date: a.summary.date,
    },
    null,
    2,
  ),
);
if (a.verification.status !== "pass") process.exitCode = 2;
