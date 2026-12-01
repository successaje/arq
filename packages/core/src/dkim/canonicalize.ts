/** DKIM canonicalisation (RFC 6376 §3.4). Inputs and outputs are binary strings. */
import type { DkimSignature, RawHeader } from "./parse.js";

export function canonicalizeHeader(h: RawHeader, mode: "simple" | "relaxed"): string {
  if (mode === "simple") return h.raw;
  const idx = h.raw.indexOf(":");
  const name = h.raw.slice(0, idx).trim().toLowerCase();
  const value = h.raw
    .slice(idx + 1)
    .replace(/\r\n/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
  return `${name}:${value}`;
}

export function canonicalizeBody(body: string, mode: "simple" | "relaxed", length?: number): string {
  let out: string;
  if (mode === "relaxed") {
    out = body
      .split("\r\n")
      .map((line) => line.replace(/[ \t]+/g, " ").replace(/ +$/, ""))
      .join("\r\n");
    out = out.replace(/(\r\n)*$/, "");
    if (out.length > 0) out += "\r\n";
  } else {
    out = body.replace(/(\r\n)*$/, "") + "\r\n";
  }
  return length !== undefined && Number.isFinite(length) ? out.slice(0, length) : out;
}

/**
 * The data the DKIM signature covers: the h= headers (each instance taken from
 * the bottom up), then the DKIM-Signature header itself with b= emptied and no
 * trailing CRLF.
 */
export function signedHeaderData(headers: RawHeader[], sig: DkimSignature): string {
  const used = new Set<RawHeader>();
  let data = "";
  for (const name of sig.signedHeaders) {
    for (let i = headers.length - 1; i >= 0; i--) {
      const h = headers[i]!;
      if (h.name.toLowerCase() === name && !used.has(h) && h !== sig.header) {
        used.add(h);
        data += `${canonicalizeHeader(h, sig.headerCanon)}\r\n`;
        break;
      }
    }
  }
  const unsigned: RawHeader = { ...sig.header, raw: emptySignatureValue(sig.header.raw) };
  return data + canonicalizeHeader(unsigned, sig.headerCanon);
}

/** Remove the value of the b= tag (but not bh=), keeping everything else byte for byte. */
export function emptySignatureValue(raw: string): string {
  return raw.replace(/(^|;)([ \t\r\n]*b[ \t\r\n]*=)[^;]*/i, "$1$2");
}
