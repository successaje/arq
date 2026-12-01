/**
 * Turn raw .eml bytes into Arq evidence: pick the sender's DKIM signature, fetch
 * its key, verify it, and describe the email. Pure apart from the DNS lookup.
 */
import { bytesToBinary } from "./bytes.js";
import { dkimKeyHash, selectorHash } from "./commitment.js";
import {
  type DkimKeyRecord,
  type DkimSignature,
  type DkimVerification,
  type DnsOptions,
  extractDkimSignatures,
  fetchDkimKeyRecord,
  fromDomain,
  pickAlignedSignature,
  verifyDkim,
} from "./dkim/index.js";
import { type EmailSummary, summarizeEmail } from "./email.js";
import type { ArqEvidence } from "./receipt.js";

export class NoDkimSignatureError extends Error {
  constructor() {
    super("This email has no DKIM signature, so there is nothing to witness. Most providers sign mail; try the original message rather than a forward.");
    this.name = "NoDkimSignatureError";
  }
}

export interface AnalyzedEmail {
  raw: Uint8Array;
  summary: EmailSummary;
  signature: DkimSignature;
  key: DkimKeyRecord;
  verification: DkimVerification;
  evidence: ArqEvidence;
  /** True when d= matches the From domain (the sender's own domain signed it) */
  aligned: boolean;
}

export async function analyzeEmail(
  raw: Uint8Array,
  opts: DnsOptions & { key?: DkimKeyRecord } = {},
): Promise<AnalyzedEmail> {
  const binary = bytesToBinary(raw);
  const from = fromDomain(binary);
  const signature = pickAlignedSignature(extractDkimSignatures(binary), from);
  if (!signature) throw new NoDkimSignatureError();

  const [summary, key] = await Promise.all([
    summarizeEmail(raw),
    opts.key ? Promise.resolve(opts.key) : fetchDkimKeyRecord(signature.domain, signature.selector, opts),
  ]);
  const verification = await verifyDkim(binary, signature, key);
  const aligned = !!from && (from === signature.domain || from.endsWith(`.${signature.domain}`));

  return {
    raw,
    summary,
    signature,
    key,
    verification,
    aligned,
    evidence: {
      domain: signature.domain,
      selector: signature.selector,
      algorithm: signature.algorithm,
      selectorHash: selectorHash(signature.domain, signature.selector),
      dkimKeyHash: key.publicKey.length ? dkimKeyHash(key.publicKey) : ("0x" as `0x${string}`),
      signedAt: signature.signedAt,
    },
  };
}
