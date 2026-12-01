import type { Hex } from "viem";

/**
 * A proof link carries the commitment and the salt in the URL fragment, which
 * browsers never send to a server. With the link and the email, anyone can check
 * the witness on /verify. Without the email, the link reveals nothing about it.
 */
export function proofLink(commitment: Hex, salt: Hex): string {
  const base = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}`;
  return `${base}/verify#c=${commitment}&s=${salt}`;
}

export function parseProofFragment(hash: string): { commitment?: Hex; salt?: Hex } {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const ok = (v: string | null) => (v && /^0x[0-9a-fA-F]{64}$/.test(v) ? (v.toLowerCase() as Hex) : undefined);
  return { commitment: ok(p.get("c")), salt: ok(p.get("s")) };
}
