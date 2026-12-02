/**
 * diana's EVM RPC refuses eth_getLogs spans wider than 10,000 blocks, so every
 * registry history query goes through blockRanges and mapLimit. A gap or an
 * overlap here silently hides (or duplicates) witnesses in the vault list.
 */
import { describe, expect, it } from "vitest";
import { blockRanges, LOG_RANGE, mapLimit, toHexQuantity } from "../src/lib/rpc";

describe("blockRanges", () => {
  it("covers the whole span in contiguous ranges no wider than the RPC allows", () => {
    const from = 11_123_813n;
    const to = 11_187_654n;
    const ranges = blockRanges(from, to);
    expect(ranges[0]![0]).toBe(from);
    expect(ranges.at(-1)![1]).toBe(to);
    for (const [start, end] of ranges) {
      expect(end >= start).toBe(true);
      expect(end - start + 1n <= LOG_RANGE).toBe(true);
    }
    for (let i = 1; i < ranges.length; i++) expect(ranges[i]![0]).toBe(ranges[i - 1]![1] + 1n);
  });

  it("splits an exact multiple of the range size without a trailing empty range", () => {
    expect(blockRanges(0n, 19_999n)).toEqual([
      [0n, 9_999n],
      [10_000n, 19_999n],
    ]);
  });

  it("returns one range for a single block and none for an empty span", () => {
    expect(blockRanges(5n, 5n)).toEqual([[5n, 5n]]);
    expect(blockRanges(6n, 5n)).toEqual([]);
  });

  it("honours a custom range size", () => {
    expect(blockRanges(1n, 5n, 2n)).toEqual([
      [1n, 2n],
      [3n, 4n],
      [5n, 5n],
    ]);
  });
});

describe("mapLimit", () => {
  it("keeps input order and never runs more than the limit at once", async () => {
    let inFlight = 0;
    let peak = 0;
    const out = await mapLimit([30, 5, 20, 1, 10], 2, async (ms, i) => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, ms));
      inFlight--;
      return i * 10;
    });
    expect(out).toEqual([0, 10, 20, 30, 40]);
    expect(peak).toBe(2);
  });

  it("handles no items", async () => {
    expect(await mapLimit([], 4, async () => 1)).toEqual([]);
  });

  it("rejects when any item fails", async () => {
    const run = mapLimit([1, 2, 3], 2, async (n) => {
      if (n === 2) throw new Error("range 2 failed");
      return n;
    });
    await expect(run).rejects.toThrow("range 2 failed");
  });
});

describe("toHexQuantity", () => {
  it("formats block numbers as JSON-RPC quantities", () => {
    expect(toHexQuantity(0n)).toBe("0x0");
    expect(toHexQuantity(11_123_813n)).toBe("0xa9bc65");
  });
});
