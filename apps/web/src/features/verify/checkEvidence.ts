/**
 * The complete check behind every verdict in Arq (record page, opened copies and
 * the public checker). Given an email and its salt:
 *   1. DKIM verifies (against the key carried with the evidence, or today's DNS key)
 *   2. the salted commitment of its DKIM signature has a witness on QoreChain
 *   3. the witness recorded the same DKIM key and selector this email was signed with
 * The verifier then applies their own cutoff date.
 */
import { type AnalyzedEmail, analyzeEmail, commitmentFor, type DkimKeyRecord, dkimKeyHash } from "@arq/core";
import type { Hex } from "viem";
import { readWitness, type WitnessRecord } from "../../lib/chain";

export interface EvidenceCheck {
  email: AnalyzedEmail;
  commitment: Hex;
  dkimValid: boolean;
  witness?: WitnessRecord;
  /** The witness recorded the key and selector this email was signed with */
  keyMatches: boolean;
  /** Set when the chain could not be read */
  chainError?: unknown;
}

export async function checkEvidence(raw: Uint8Array, salt: Hex, key?: DkimKeyRecord): Promise<EvidenceCheck> {
  const email = await analyzeEmail(raw, key ? { key } : {});
  const commitment = commitmentFor({ salt, dkimSignature: email.signature.signature });
  let witness: WitnessRecord | undefined;
  let chainError: unknown;
  try {
    witness = await readWitness(commitment);
  } catch (err) {
    chainError = err;
  }
  const keyMatches =
    !!witness?.found &&
    email.key.publicKey.length > 0 &&
    witness.dkimKeyHash.toLowerCase() === dkimKeyHash(email.key.publicKey).toLowerCase() &&
    witness.selectorHash.toLowerCase() === email.evidence.selectorHash.toLowerCase();
  return { email, commitment, dkimValid: email.verification.status === "pass", witness, keyMatches, chainError };
}

export type Verdict = "authentic" | "after-cutoff" | "not-witnessed" | "invalid" | "mismatch" | "unknown";

export function verdictFor(c: EvidenceCheck, cutoffMs: number): Verdict {
  if (!c.dkimValid) return "invalid";
  if (c.chainError) return "unknown";
  if (!c.witness?.found) return "not-witnessed";
  if (!c.keyMatches) return "mismatch";
  return Number(c.witness.timestamp) * 1000 <= cutoffMs ? "authentic" : "after-cutoff";
}
