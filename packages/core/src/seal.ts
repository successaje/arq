/** Sealing and opening Arq bundles with QoreSeal (ML-KEM-1024, client side). */
import { envelopeFromText, envelopeToText, open, type SealKeyPair, type SealRecipient, seal } from "@qorechain/qoreseal";
import { hexToBytes } from "viem";
import { type ArqBundleV1, type ArqSealedFileV1, SEAL_PURPOSE } from "./receipt.js";

export class NotARecipientError extends Error {
  constructor() {
    super("This sealed copy was not sent to your vault, so your key cannot open it.");
    this.name = "NotARecipientError";
  }
}

export class InvalidSealedFileError extends Error {
  constructor(message = "This is not an Arq sealed copy, or it is damaged.") {
    super(message);
    this.name = "InvalidSealedFileError";
  }
}

/**
 * Seal a bundle to every recipient. `mlkem` mode: every recipient entry is pure
 * ML-KEM-1024, so a recipient needs only the key the chain (or ArqRegistry) holds.
 */
export function sealBundle(bundle: ArqBundleV1, recipients: SealRecipient[]): ArqSealedFileV1 {
  if (recipients.length === 0) throw new Error("A sealed copy needs at least one recipient.");
  const envelope = seal({
    chainId: bundle.chainId,
    purpose: SEAL_PURPOSE,
    recipients: recipients.map((r) => ({ mlkemPublicKey: r.mlkemPublicKey })),
    plaintext: new TextEncoder().encode(JSON.stringify(bundle)),
    aad: hexToBytes(bundle.commitment),
    mode: "mlkem",
  });
  return {
    kind: "arq-sealed",
    version: 1,
    chainId: bundle.chainId,
    registry: bundle.registry,
    commitment: bundle.commitment,
    envelope: envelopeToText(envelope),
  };
}

export function parseSealedFile(text: string): ArqSealedFileV1 {
  let file: ArqSealedFileV1;
  try {
    file = JSON.parse(text) as ArqSealedFileV1;
  } catch {
    throw new InvalidSealedFileError();
  }
  if (file?.kind !== "arq-sealed" || file.version !== 1 || !file.envelope?.startsWith("qoreseal:")) {
    throw new InvalidSealedFileError();
  }
  return file;
}

export function openSealedFile(file: ArqSealedFileV1, keys: SealKeyPair): ArqBundleV1 {
  let plaintext: Uint8Array;
  try {
    plaintext = open({
      chainId: file.chainId,
      purpose: SEAL_PURPOSE,
      envelope: envelopeFromText(file.envelope),
      keys,
      aad: hexToBytes(file.commitment),
    });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "NOT_A_RECIPIENT" || code === "DECRYPTION_FAILED") throw new NotARecipientError();
    throw new InvalidSealedFileError();
  }
  const bundle = JSON.parse(new TextDecoder().decode(plaintext)) as ArqBundleV1;
  if (bundle.kind !== "arq-bundle" || bundle.commitment.toLowerCase() !== file.commitment.toLowerCase()) {
    throw new InvalidSealedFileError("The sealed copy does not match its witness record.");
  }
  return bundle;
}
