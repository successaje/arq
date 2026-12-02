import { base64ToBytes, bytesToBase64 } from "@arq/core";
import type { Hex } from "viem";

/**
 * A proof link carries, in the URL fragment (never sent to any server):
 *   c = the commitment on chain
 *   s = the salt that ties it to one specific email
 *   k = the sender's DKIM key record as it was at witness time (optional)
 * With the link and the email, anyone can check the witness on /verify, even
 * years later when the sender has rotated that key out of DNS: the chain stores
 * the key's hash, so a substituted key is caught. Without the email, the link
 * reveals nothing about it.
 */
export interface ProofParams {
  commitment?: Hex;
  salt?: Hex;
  keyRecord?: string;
}

const b64url = (s: string) => bytesToBase64(new TextEncoder().encode(s)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s: string) => new TextDecoder().decode(base64ToBytes(s.replace(/-/g, "+").replace(/_/g, "/")));

export function proofLink(commitment: Hex, salt: Hex, keyRecord?: string): string {
  const base = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}`;
  const k = keyRecord ? `&k=${b64url(keyRecord)}` : "";
  return `${base}/verify#c=${commitment}&s=${salt}${k}`;
}

export function parseProof(text: string): ProofParams {
  const frag = text.includes("#") ? text.slice(text.indexOf("#") + 1) : text;
  const p = new URLSearchParams(frag);
  const hex = (v: string | null) => (v && /^0x[0-9a-fA-F]{64}$/.test(v.trim()) ? (v.trim().toLowerCase() as Hex) : undefined);
  let keyRecord: string | undefined;
  try {
    const k = p.get("k");
    keyRecord = k ? unb64url(k) : undefined;
  } catch {
    keyRecord = undefined;
  }
  // A bare salt pasted on its own is accepted too.
  const bare = hex(text);
  return { commitment: hex(p.get("c")), salt: hex(p.get("s")) ?? bare, keyRecord };
}
