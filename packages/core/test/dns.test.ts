/**
 * Key lookups decide whether an email can be witnessed or checked at all, so a
 * single resolver being down must not look like a missing key.
 */
import { describe, expect, it } from "vitest";
import { DkimKeyNotFoundError, DOH_ENDPOINTS, fetchDkimKeyRecord } from "../src/dkim/dns.js";

const P = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA"; // 33 bytes once decoded
const RECORD = `v=DKIM1; k=rsa; p=${P}`;

type Reply = { status?: number; json?: unknown; throws?: unknown };

/** A fake fetch that answers per resolver host and records which hosts were asked. */
function resolvers(replies: Record<string, Reply>) {
  const asked: string[] = [];
  const fetch = (async (input: string | URL | Request) => {
    const host = new URL(String(input)).host;
    asked.push(host);
    const reply = replies[host];
    if (!reply) throw new Error(`unexpected resolver ${host}`);
    if (reply.throws) throw reply.throws;
    return new Response(JSON.stringify(reply.json ?? {}), { status: reply.status ?? 200 });
  }) as typeof globalThis.fetch;
  return { fetch, asked };
}

const txt = (data: string) => ({ Status: 0, Answer: [{ name: "arq2026._domainkey.acme-demo.test", type: 16, TTL: 300, data }] });

describe("fetchDkimKeyRecord", () => {
  it("asks Cloudflare first and joins a TXT record split into several strings", async () => {
    const { fetch, asked } = resolvers({ "cloudflare-dns.com": { json: txt(`"v=DKIM1; k=rsa; " "p=${P}"`) } });
    const key = await fetchDkimKeyRecord("acme-demo.test", "arq2026", { fetch });
    expect(asked).toEqual(["cloudflare-dns.com"]);
    expect(key.raw).toBe(RECORD);
    expect(key.publicKey.length).toBe(33);
  });

  it("falls back to Google when Cloudflare is unreachable", async () => {
    const { fetch, asked } = resolvers({
      "cloudflare-dns.com": { throws: new TypeError("Failed to fetch") },
      "dns.google": { json: txt(RECORD) },
    });
    expect((await fetchDkimKeyRecord("acme-demo.test", "arq2026", { fetch })).raw).toBe(RECORD);
    expect(asked).toEqual(["cloudflare-dns.com", "dns.google"]);
  });

  it("falls back on an HTTP error, a SERVFAIL or a body that is not JSON", async () => {
    const broken = [{ status: 503 }, { json: { Status: 2 } }, { json: { Status: 5 } }];
    for (const cloudflare of broken) {
      const { fetch, asked } = resolvers({ "cloudflare-dns.com": cloudflare, "dns.google": { json: txt(RECORD) } });
      expect((await fetchDkimKeyRecord("acme-demo.test", "arq2026", { fetch })).raw).toBe(RECORD);
      expect(asked).toEqual(["cloudflare-dns.com", "dns.google"]);
    }
    const portal = (async (input: string | URL | Request) =>
      new URL(String(input)).host === "dns.google"
        ? new Response(JSON.stringify(txt(RECORD)))
        : new Response("<html>Sign in to the Wi-Fi</html>")) as typeof globalThis.fetch;
    expect((await fetchDkimKeyRecord("acme-demo.test", "arq2026", { fetch: portal })).raw).toBe(RECORD);
  });

  it("treats NXDOMAIN or an answer without a key as final", async () => {
    for (const json of [{ Status: 3 }, { Status: 0 }, txt("v=spf1 -all")]) {
      const { fetch, asked } = resolvers({ "cloudflare-dns.com": { json } });
      await expect(fetchDkimKeyRecord("acme-demo.test", "retired", { fetch })).rejects.toThrow(DkimKeyNotFoundError);
      expect(asked).toEqual(["cloudflare-dns.com"]);
    }
  });

  it("names every resolver's failure when none answers, without claiming the key is gone", async () => {
    const { fetch } = resolvers({
      "cloudflare-dns.com": { status: 502 },
      "dns.google": { throws: new TypeError("Failed to fetch") },
    });
    const err = await fetchDkimKeyRecord("acme-demo.test", "arq2026", { fetch }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(DkimKeyNotFoundError);
    expect((err as Error).message).toContain("cloudflare-dns.com: HTTP 502");
    expect((err as Error).message).toContain("dns.google: Failed to fetch");
  });

  it("asks only the resolver the caller chose", async () => {
    const { fetch, asked } = resolvers({ "dns.google": { status: 500 } });
    await expect(fetchDkimKeyRecord("acme-demo.test", "arq2026", { fetch, endpoint: DOH_ENDPOINTS[1] })).rejects.toThrow(
      "dns.google: HTTP 500",
    );
    expect(asked).toEqual(["dns.google"]);
  });

  it("stops at once when the caller aborts", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, asked } = resolvers({
      "cloudflare-dns.com": { throws: new DOMException("The operation was aborted.", "AbortError") },
      "dns.google": { json: txt(RECORD) },
    });
    await expect(fetchDkimKeyRecord("acme-demo.test", "arq2026", { fetch, signal: controller.signal })).rejects.toThrow("aborted");
    expect(asked).toEqual(["cloudflare-dns.com"]);
  });
});
