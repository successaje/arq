/**
 * Minimal JSON-RPC over fetch, for the public pages: block height and log
 * counts without loading viem on a first visit. App routes use viem (lib/chain).
 */
import { config } from "./config";

/**
 * diana's EVM RPC rejects log queries spanning more than 10,000 blocks
 * ("maximum [from, to] blocks distance: 10000"), and the chain makes ~50k
 * blocks a day, so every history query is split into ranges of this size.
 */
export const LOG_RANGE = 10_000n;

let nextId = 0;

export async function rpc<T>(method: string, params: unknown[] = [], signal?: AbortSignal): Promise<T> {
  const res = await fetch(config.evmRpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++nextId, method, params }),
    signal,
  });
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
  const body = (await res.json()) as { result?: T; error?: { message?: string } };
  if (body.error) throw new Error(`${method}: ${body.error.message ?? "RPC error"}`);
  return body.result as T;
}

/** Inclusive [from, to] block ranges no wider than the RPC allows. */
export function blockRanges(from: bigint, to: bigint, size: bigint = LOG_RANGE): [bigint, bigint][] {
  const out: [bigint, bigint][] = [];
  for (let start = from; start <= to; start += size) {
    const end = start + size - 1n;
    out.push([start, end < to ? end : to]);
  }
  return out;
}

/** Map with at most `limit` promises in flight; results keep input order. */
export async function mapLimit<T, R>(items: readonly T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!, i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export const toHexQuantity = (n: bigint) => `0x${n.toString(16)}`;
