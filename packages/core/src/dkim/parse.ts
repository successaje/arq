/**
 * RFC 5322 header splitting and DKIM-Signature / key-record parsing.
 * Works on "binary strings" (one char per octet) so 8-bit bodies survive.
 */
import { base64ToBytes } from "../bytes.js";

export interface RawHeader {
  /** Field name as written */
  name: string;
  /** The complete field including the name and any folding, without the final CRLF */
  raw: string;
  /** Unfolded value, trimmed (for display and tag parsing) */
  value: string;
}

export interface RawMessage {
  headers: RawHeader[];
  /** Body octets after the blank line (CRLF line endings) */
  body: string;
}

export interface DkimSignature {
  /** d= signing domain (lowercase) */
  domain: string;
  /** s= selector */
  selector: string;
  /** a= e.g. rsa-sha256, ed25519-sha256 */
  algorithm: string;
  headerCanon: "simple" | "relaxed";
  bodyCanon: "simple" | "relaxed";
  /** h= signed header field names, lowercase, in order */
  signedHeaders: string[];
  /** bh= body hash, base64 */
  bodyHash: string;
  /** b= decoded signature bytes: what Arq commits to */
  signature: Uint8Array;
  /** l= body length limit, if any */
  bodyLength?: number;
  /** t= signing time (unix seconds), if present */
  signedAt?: number;
  /** x= expiry (unix seconds), if present */
  expiresAt?: number;
  /** The raw DKIM-Signature header this came from */
  header: RawHeader;
}

export interface DkimKeyRecord {
  version?: string;
  /** k= key type, default rsa */
  keyType: string;
  /** decoded p= bytes (empty means revoked) */
  publicKey: Uint8Array;
  /** t= flags, e.g. "y" (testing) or "s" */
  flags: string[];
  raw: string;
}

/** Normalise line endings to CRLF (exported .eml files often use bare LF). */
export function toCrlf(text: string): string {
  return text.replace(/\r?\n/g, "\r\n");
}

export function splitMessage(binary: string): RawMessage {
  const text = toCrlf(binary);
  const sep = text.indexOf("\r\n\r\n");
  const head = sep === -1 ? text : text.slice(0, sep);
  const body = sep === -1 ? "" : text.slice(sep + 4);
  const headers: RawHeader[] = [];
  for (const line of head.split("\r\n")) {
    if (/^[ \t]/.test(line) && headers.length > 0) {
      const last = headers[headers.length - 1]!;
      last.raw += `\r\n${line}`;
      last.value = `${last.value} ${line.trim()}`.trim();
      continue;
    }
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    headers.push({ name: line.slice(0, idx).trim(), raw: line, value: line.slice(idx + 1).trim() });
  }
  return { headers, body };
}

export function parseTagList(value: string): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const part of value.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).replace(/\s+/g, "").toLowerCase();
    if (!(key in tags)) tags[key] = part.slice(idx + 1).trim();
  }
  return tags;
}

function canonPair(c: string | undefined): ["simple" | "relaxed", "simple" | "relaxed"] {
  const [h, b] = (c ?? "simple/simple").toLowerCase().split("/");
  const norm = (x: string | undefined): "simple" | "relaxed" => (x === "relaxed" ? "relaxed" : "simple");
  return [norm(h), norm(b ?? "simple")];
}

export function parseDkimSignature(header: RawHeader): DkimSignature {
  const t = parseTagList(header.value);
  if (!t.d || !t.s || !t.b || !t.bh || !t.h) throw new Error("DKIM-Signature is missing a required tag (d, s, b, bh or h)");
  const [headerCanon, bodyCanon] = canonPair(t.c);
  return {
    domain: t.d.toLowerCase(),
    selector: t.s,
    algorithm: (t.a ?? "rsa-sha256").toLowerCase(),
    headerCanon,
    bodyCanon,
    signedHeaders: t.h.split(":").map((x) => x.trim().toLowerCase()).filter(Boolean),
    bodyHash: t.bh.replace(/\s+/g, ""),
    signature: base64ToBytes(t.b),
    bodyLength: t.l !== undefined ? Number(t.l) : undefined,
    signedAt: t.t !== undefined ? Number(t.t) : undefined,
    expiresAt: t.x !== undefined ? Number(t.x) : undefined,
    header,
  };
}

export function extractDkimSignatures(binary: string): DkimSignature[] {
  return splitMessage(binary)
    .headers.filter((h) => h.name.toLowerCase() === "dkim-signature")
    .flatMap((h) => {
      try {
        return [parseDkimSignature(h)];
      } catch {
        return [];
      }
    });
}

/** Domain of the From: header (for alignment), lowercased. */
export function fromDomain(binary: string): string | undefined {
  const from = splitMessage(binary).headers.find((h) => h.name.toLowerCase() === "from")?.value;
  return from?.match(/@([A-Za-z0-9.-]+)/)?.[1]?.toLowerCase();
}

/**
 * The signature that speaks for the sender: d= equal to (or a parent of) the
 * From domain, else the first one (often the email provider's).
 */
export function pickAlignedSignature(sigs: DkimSignature[], from?: string): DkimSignature | undefined {
  if (!from) return sigs[0];
  return sigs.find((s) => s.domain === from) ?? sigs.find((s) => from.endsWith(`.${s.domain}`)) ?? sigs[0];
}

export function parseDkimKeyRecord(txt: string): DkimKeyRecord {
  const t = parseTagList(txt);
  if (t.p === undefined) throw new Error("The DKIM key record has no p= tag");
  return {
    version: t.v,
    keyType: (t.k ?? "rsa").toLowerCase(),
    publicKey: base64ToBytes(t.p),
    flags: (t.t ?? "").split(":").map((x) => x.trim()).filter(Boolean),
    raw: txt,
  };
}
