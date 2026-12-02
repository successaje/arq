/** What a verdict tells people, shared by the verdict panel and downloadable reports. */
import { type EvidenceCheck, type Verdict, verdictFor } from "./checkEvidence";

export type VerdictTone = "pass" | "fail" | "warn" | "neutral";

export interface VerdictCopy {
  title: string;
  text: string;
  tone: VerdictTone;
}

export const VERDICT_COPY: Record<Verdict, VerdictCopy> = {
  authentic: {
    title: "Authentic",
    text: "This exact signed email was witnessed with a post-quantum key before your cutoff. A key broken later can't have produced it.",
    tone: "pass",
  },
  "after-cutoff": {
    title: "Witnessed, but after your cutoff",
    text: "The witness is real, but it was made after the date you chose, so it can't rule out a forgery made with a broken key.",
    tone: "warn",
  },
  "not-witnessed": {
    title: "No witness found",
    text: "Nobody recorded this email and salt on QoreChain. Check that you have the right salt or proof link. Without a witness, the DKIM signature alone can't be trusted after Q-Day.",
    tone: "fail",
  },
  mismatch: {
    title: "The witness doesn't match this email",
    text: "A witness exists, but it recorded a different DKIM key or selector than this email was signed with. Treat the email as unproven.",
    tone: "fail",
  },
  invalid: {
    title: "The signature doesn't check out",
    text: "This email's DKIM signature is invalid: it was changed after the sender signed it, or it isn't the original message.",
    tone: "fail",
  },
  unknown: {
    title: "Couldn't reach QoreChain",
    text: "The email's signature is fine, but the witness lookup failed. Try again in a moment.",
    tone: "neutral",
  },
};

const NOT_CONFIGURED: VerdictCopy = {
  title: "Witness lookup isn't available here",
  text: "This build of Arq isn't connected to a registry, so the witness can't be looked up. The email's own signature checks out.",
  tone: "neutral",
};

/** The verdict for a check against a cutoff, with the words to show for it. */
export function describeVerdict(check: EvidenceCheck, cutoffMs: number): VerdictCopy & { verdict: Verdict } {
  const verdict = verdictFor(check, cutoffMs);
  const notConfigured = (check.chainError as Error | undefined)?.name === "RegistryNotConfiguredError";
  return { verdict, ...(notConfigured ? NOT_CONFIGURED : VERDICT_COPY[verdict]) };
}
