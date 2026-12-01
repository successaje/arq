/**
 * DKIM signature verification that runs in browsers and Node (WebCrypto +
 * @noble/curves). Supports rsa-sha256, rsa-sha1 (legacy) and ed25519-sha256.
 */
import { ed25519 } from "@noble/curves/ed25519.js";
import { sha1 } from "@noble/hashes/legacy.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { binaryToBytes, bytesToBase64 } from "../bytes.js";
import { canonicalizeBody, signedHeaderData } from "./canonicalize.js";
import { type DkimKeyRecord, type DkimSignature, splitMessage } from "./parse.js";

export type DkimStatus = "pass" | "fail" | "unsupported";

export interface DkimVerification {
  status: DkimStatus;
  /** Plain-language reason when status is not "pass" */
  reason?: string;
  bodyHashMatches: boolean;
}

function digest(alg: string, data: Uint8Array): Uint8Array {
  return alg.endsWith("sha1") ? sha1(data) : sha256(data);
}

/** Wrap a PKCS#1 RSAPublicKey (some DNS records publish this form) into SubjectPublicKeyInfo. */
function toSpki(key: Uint8Array): Uint8Array {
  // SPKI is SEQUENCE { SEQUENCE { OID rsaEncryption, NULL }, BIT STRING }; PKCS#1 is SEQUENCE { INTEGER n, INTEGER e }.
  const rsaOid = [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01];
  const head = Array.from(key.subarray(0, 24));
  const hasOid = head.some((_, i) => rsaOid.every((b, j) => head[i + j] === b));
  if (hasOid) return key;
  const der = (tag: number, body: Uint8Array): Uint8Array => {
    const len = body.length;
    const head =
      len < 0x80 ? [tag, len] : len < 0x100 ? [tag, 0x81, len] : [tag, 0x82, (len >> 8) & 0xff, len & 0xff];
    return new Uint8Array([...head, ...body]);
  };
  const algId = der(0x30, new Uint8Array([...rsaOid, 0x05, 0x00]));
  const bitString = der(0x03, new Uint8Array([0x00, ...key]));
  return der(0x30, new Uint8Array([...algId, ...bitString]));
}

async function verifyRsa(alg: string, key: Uint8Array, signature: Uint8Array, data: Uint8Array): Promise<boolean> {
  const subtle = globalThis.crypto.subtle;
  const hash = alg.endsWith("sha1") ? "SHA-1" : "SHA-256";
  const spki = toSpki(key);
  const cryptoKey = await subtle.importKey(
    "spki",
    spki.buffer.slice(spki.byteOffset, spki.byteOffset + spki.byteLength) as ArrayBuffer,
    { name: "RSASSA-PKCS1-v1_5", hash },
    false,
    ["verify"],
  );
  return subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    signature.slice().buffer as ArrayBuffer,
    data.slice().buffer as ArrayBuffer,
  );
}

/** Verify one DKIM signature of `binary` (the raw message, one char per octet) against its key. */
export async function verifyDkim(binary: string, sig: DkimSignature, key: DkimKeyRecord): Promise<DkimVerification> {
  if (key.publicKey.length === 0) {
    return { status: "fail", reason: "The sender's domain has revoked this DKIM key.", bodyHashMatches: false };
  }
  if (sig.expiresAt !== undefined && sig.expiresAt * 1000 < Date.now()) {
    // An expired signature still proves who signed; we report but do not fail on it.
  }

  const { headers, body } = splitMessage(binary);
  const canonBody = canonicalizeBody(body, sig.bodyCanon, sig.bodyLength);
  const bodyHash = bytesToBase64(digest(sig.algorithm, binaryToBytes(canonBody)));
  const bodyHashMatches = bodyHash === sig.bodyHash;
  if (!bodyHashMatches) {
    return { status: "fail", reason: "The body was changed after the sender signed it.", bodyHashMatches };
  }

  const data = binaryToBytes(signedHeaderData(headers, sig));
  let ok: boolean;
  try {
    if (sig.algorithm === "rsa-sha256" || sig.algorithm === "rsa-sha1") {
      if (key.keyType !== "rsa") return { status: "fail", reason: "Key type does not match the signature algorithm.", bodyHashMatches };
      ok = await verifyRsa(sig.algorithm, key.publicKey, sig.signature, data);
    } else if (sig.algorithm === "ed25519-sha256") {
      if (key.keyType !== "ed25519") return { status: "fail", reason: "Key type does not match the signature algorithm.", bodyHashMatches };
      // RFC 8463: Ed25519 signs the SHA-256 of the header data.
      ok = ed25519.verify(sig.signature, sha256(data), key.publicKey);
    } else {
      return { status: "unsupported", reason: `Unsupported DKIM algorithm ${sig.algorithm}.`, bodyHashMatches };
    }
  } catch {
    return { status: "fail", reason: "The sender's DKIM key could not be read.", bodyHashMatches };
  }
  return ok
    ? { status: "pass", bodyHashMatches }
    : { status: "fail", reason: "The headers were changed, or the signature does not match this key.", bodyHashMatches };
}
