/**
 * DKIM key lookup over DNS-over-HTTPS (JSON API). Cloudflare and Google both send
 * CORS headers, so this works in the browser and in Node without a resolver.
 * This returns TODAY's key: emails whose key has since been rotated out of DNS
 * need a historical source (Arq key sightings, or the zkEmail DKIM archive).
 */
import { type DkimKeyRecord, parseDkimKeyRecord } from "./parse.js";

export const DOH_ENDPOINTS = ["https://cloudflare-dns.com/dns-query", "https://dns.google/resolve"] as const;

export class DkimKeyNotFoundError extends Error {
  constructor(public readonly name_: string) {
    super(`No DKIM key is published at ${name_}. The sender may have rotated it.`);
    this.name = "DkimKeyNotFoundError";
  }
}

export interface DnsOptions {
  endpoint?: string;
  fetch?: typeof fetch;
  signal?: AbortSignal;
}

export async function fetchDkimKeyRecord(domain: string, selector: string, opts: DnsOptions = {}): Promise<DkimKeyRecord> {
  const name = `${selector}._domainkey.${domain}`;
  const endpoint = opts.endpoint ?? DOH_ENDPOINTS[0];
  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const res = await doFetch(`${endpoint}?name=${encodeURIComponent(name)}&type=TXT`, {
    headers: { accept: "application/dns-json" },
    signal: opts.signal,
  });
  if (!res.ok) throw new Error(`DNS lookup for ${name} failed (HTTP ${res.status}).`);
  const body = (await res.json()) as { Answer?: { type: number; data: string }[] };
  const txt = (body.Answer ?? [])
    .filter((a) => a.type === 16)
    .map((a) => a.data.replace(/^"|"$/g, "").replace(/"\s*"/g, ""))
    .find((d) => /(^|;)\s*p=/.test(d));
  if (!txt) throw new DkimKeyNotFoundError(name);
  return parseDkimKeyRecord(txt);
}
