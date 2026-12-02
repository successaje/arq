/**
 * DKIM keys for Northwind Labs, Arq's fictional demo sender. The domain is under
 * .example, which is reserved (RFC 2606): DNS can never answer for it and no real
 * mail can come from it. So its keys ship here, published the way DNS would, and
 * are used for that domain only. Every other domain's key comes from DNS.
 *
 * northwind-dkim.txt is the Q-Day demo's key (selector nl2026); each
 * northwind-dkim-<selector>.txt is a sample from `pnpm arq:sample-email`.
 */
import { type DkimKeyRecord, parseDkimKeyRecord } from "@arq/core/dkim";

export const SAMPLE_DOMAIN = "northwind-labs.example";

const records = import.meta.glob<string>("./northwind-dkim*.txt", { query: "?raw", import: "default", eager: true });

const KEYS = new Map<string, DkimKeyRecord>(
  Object.entries(records).map(([path, text]) => {
    const selector = /northwind-dkim-([a-z0-9]+)\.txt$/.exec(path)?.[1] ?? "nl2026";
    return [selector, parseDkimKeyRecord(text.trim())];
  }),
);

/** The bundled key when this email is signed as Northwind Labs, else undefined (use DNS). */
export function sampleKeyFor(raw: Uint8Array): DkimKeyRecord | undefined {
  const text = new TextDecoder("latin1").decode(raw.subarray(0, 64 * 1024));
  const headerEnd = text.search(/\r?\n\r?\n/);
  const headers = (headerEnd < 0 ? text : text.slice(0, headerEnd)).replace(/\r?\n[ \t]+/g, " ");
  for (const line of headers.split(/\r?\n/)) {
    if (!/^dkim-signature:/i.test(line)) continue;
    const tag = (name: string) => new RegExp(`(?:^|[;:\\s])${name}=\\s*([^;\\s]+)`, "i").exec(line.slice(15))?.[1];
    if (tag("d")?.toLowerCase() !== SAMPLE_DOMAIN) continue;
    const key = KEYS.get(tag("s")?.toLowerCase() ?? "");
    if (key) return key;
  }
  return undefined;
}

/** Whether a DKIM signing domain is the fictional demo sender. */
export const isSampleDomain = (domain: string) => domain.toLowerCase() === SAMPLE_DOMAIN;
