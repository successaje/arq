/**
 * DKIM key lookup over DNS-over-HTTPS (JSON API). Cloudflare and Google both send
 * CORS headers, so this works in the browser and in Node without a resolver.
 *
 * The resolvers are asked in order. One that is unreachable, returns an HTTP
 * error or answers SERVFAIL says nothing about the key, so the next one is asked.
 * An answer from a working resolver (NXDOMAIN, or no record with p=) is final.
 *
 * This returns TODAY's key: emails whose key has since been rotated out of DNS
 * need a historical source (Arq key sightings, or the zkEmail DKIM archive).
 */
import { type DkimKeyRecord, parseDkimKeyRecord } from "./parse.js";

export const DOH_ENDPOINTS = ["https://cloudflare-dns.com/dns-query", "https://dns.google/resolve"] as const;

/** DNS response codes (RFC 1035) that are real answers about the name. */
const NOERROR = 0;
const NXDOMAIN = 3;
const TXT = 16;

export class DkimKeyNotFoundError extends Error {
  constructor(public readonly name_: string) {
    super(`No DKIM key is published at ${name_}. The sender may have rotated it.`);
    this.name = "DkimKeyNotFoundError";
  }
}

export interface DnsOptions {
  /** Ask only this resolver instead of DOH_ENDPOINTS in turn */
  endpoint?: string;
  fetch?: typeof fetch;
  signal?: AbortSignal;
}

interface DohAnswer {
  Status?: number;
  Answer?: { type: number; data: string }[];
}

export async function fetchDkimKeyRecord(domain: string, selector: string, opts: DnsOptions = {}): Promise<DkimKeyRecord> {
  const name = `${selector}._domainkey.${domain}`;
  const endpoints = opts.endpoint ? [opts.endpoint] : DOH_ENDPOINTS;
  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const failures: string[] = [];

  for (const endpoint of endpoints) {
    let answer: DohAnswer;
    try {
      answer = await queryTxt(doFetch, endpoint, name, opts.signal);
    } catch (err) {
      // Aborting is the caller's decision, not a resolver failure.
      if (opts.signal?.aborted) throw err;
      failures.push(`${new URL(endpoint).host}: ${err instanceof Error ? err.message : String(err)}`);
      continue;
    }
    const txt = keyRecordText(answer);
    if (!txt) throw new DkimKeyNotFoundError(name);
    return parseDkimKeyRecord(txt);
  }
  throw new Error(`DNS lookup for ${name} failed (${failures.join("; ")}).`);
}

async function queryTxt(doFetch: typeof fetch, endpoint: string, name: string, signal?: AbortSignal): Promise<DohAnswer> {
  const res = await doFetch(`${endpoint}?name=${encodeURIComponent(name)}&type=TXT`, {
    headers: { accept: "application/dns-json" },
    signal,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const answer = (await res.json()) as DohAnswer;
  // SERVFAIL, REFUSED and the like are the resolver's problem, not an answer.
  if (answer.Status !== undefined && answer.Status !== NOERROR && answer.Status !== NXDOMAIN) {
    throw new Error(`DNS status ${answer.Status}`);
  }
  return answer;
}

/** The TXT record carrying p=, with multi-string records joined (Cloudflare quotes each string). */
function keyRecordText(answer: DohAnswer): string | undefined {
  return (answer.Answer ?? [])
    .filter((a) => a.type === TXT)
    .map((a) => a.data.replace(/^"|"$/g, "").replace(/"\s*"/g, ""))
    .find((d) => /(^|;)\s*p=/.test(d));
}
