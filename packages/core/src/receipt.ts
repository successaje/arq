/**
 * Off-chain documents.
 *
 * - ArqBundle: SEALED (ML-KEM-1024) to the owner's vault and any recipients.
 *   Carries the raw email, the salt and the DKIM key record as fetched, so the
 *   evidence travels with everything needed to re-check it later.
 * - ArqSealedFile: the .arq file people exchange. The commitment is public (it is
 *   on chain) and is the envelope's associated data, so opening it proves the
 *   bundle belongs to that witness.
 */
import type { Hex } from "viem";

/** QoreSeal `purpose` for Arq bundles. Changing it makes old envelopes unopenable. */
export const SEAL_PURPOSE = "arq-evidence-v1";

export interface ArqEvidence {
  domain: string;
  selector: string;
  algorithm: string;
  /** keccak256 of "<selector>._domainkey.<domain>" */
  selectorHash: Hex;
  /** sha256 of the DKIM key's p= bytes */
  dkimKeyHash: Hex;
  /** DKIM t= (unix seconds), if the sender set it */
  signedAt?: number;
}

export interface ArqBundleV1 {
  kind: "arq-bundle";
  version: 1;
  chainId: string;
  registry: Hex;
  commitment: Hex;
  salt: Hex;
  /** The raw .eml, base64 */
  emlBase64: string;
  evidence: ArqEvidence;
  /** The DKIM key record as fetched at witness time */
  dkimKeyRecord: string;
  /** Display details, so a recipient sees what it is before re-parsing */
  subject: string;
  from?: string;
  witnessedBy: Hex;
}

export interface ArqSealedFileV1 {
  kind: "arq-sealed";
  version: 1;
  chainId: string;
  registry: Hex;
  commitment: Hex;
  /** "qoreseal:<base64url>" envelope */
  envelope: string;
}
