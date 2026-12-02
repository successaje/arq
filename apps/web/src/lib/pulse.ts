/**
 * Live network pulse for the public pages: the latest diana block, and how many
 * witnesses and vault keys the registry holds. Plain fetch (lib/rpc), shared by
 * every component through one store, polling only while someone is watching and
 * the tab is visible. Counts are cached per registry so a repeat visit only
 * scans the blocks it hasn't seen.
 */
import { useSyncExternalStore } from "react";
import { config } from "./config";
import { blockRanges, mapLimit, rpc, toHexQuantity } from "./rpc";

/** keccak256 of the ArqRegistry event signatures (contracts/src/ArqRegistry.sol). */
const TOPIC_WITNESSED = "0xf79cf569bfb21d5d423bf7d7136674d5bc7a3f5e4c7b6fd602de6ab93c712e2d"; // Witnessed(bytes32,address,bytes32,bytes32,uint256)
const TOPIC_VAULT_KEY = "0x4285b7965b3d6785c5121fa19c65c280b24a34601d15511154db57f8662d25f9"; // VaultKeyPublished(address,bytes32,bytes,uint256)

const BLOCK_POLL_MS = 4_000;
const COUNT_POLL_MS = 45_000;
const CACHE_KEY = "arq.pulse.v1";

export interface Pulse {
  status: "loading" | "live" | "offline";
  block?: bigint;
  /** ms since epoch when `block` was first seen here */
  blockSeenAt?: number;
  /** average seconds per block over the last observation window */
  blockTime?: number;
  witnesses?: number;
  vaultKeys?: number;
  /** distinct accounts that have witnessed */
  accounts?: number;
}

interface Cache {
  registry: string;
  scannedTo: string;
  witnesses: number;
  vaultKeys: number;
  accounts: string[];
}

interface RawLog {
  topics: string[];
}

let state: Pulse = { status: "loading" };
const listeners = new Set<() => void>();
let blockTimer: ReturnType<typeof setTimeout> | undefined;
let countTimer: ReturnType<typeof setTimeout> | undefined;
let firstSeen: { block: bigint; at: number } | undefined;
let counting = false;

function set(patch: Partial<Pulse>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

function loadCache(): Cache | undefined {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as Cache | null;
    return c && c.registry === config.registry?.toLowerCase() ? c : undefined;
  } catch {
    return undefined;
  }
}

function saveCache(c: Cache) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* storage full or blocked: recount next visit */
  }
}

async function pollBlock() {
  try {
    const block = BigInt(await rpc<string>("eth_blockNumber"));
    const now = Date.now();
    if (!firstSeen) firstSeen = { block, at: now };
    const elapsed = (now - firstSeen.at) / 1000;
    const blocks = Number(block - firstSeen.block);
    const patch: Partial<Pulse> = { status: "live" };
    if (block !== state.block) Object.assign(patch, { block, blockSeenAt: now });
    if (blocks > 0 && elapsed > 6) patch.blockTime = elapsed / blocks;
    set(patch);
  } catch {
    if (state.block === undefined) set({ status: "offline" });
  }
  schedule();
}

async function countEvents() {
  if (!config.registry || counting || !state.block) return;
  counting = true;
  try {
    const registry = config.registry.toLowerCase();
    const latest = state.block;
    const cache = loadCache();
    let from = config.registryFromBlock;
    let witnesses = 0;
    let vaultKeys = 0;
    const accounts = new Set<string>();
    if (cache && BigInt(cache.scannedTo) < latest) {
      from = BigInt(cache.scannedTo) + 1n;
      witnesses = cache.witnesses;
      vaultKeys = cache.vaultKeys;
      for (const a of cache.accounts) accounts.add(a);
    }
    if (cache && BigInt(cache.scannedTo) >= latest) {
      set({ witnesses: cache.witnesses, vaultKeys: cache.vaultKeys, accounts: cache.accounts.length });
      return;
    }
    const ranges = blockRanges(from, latest);
    const parts = await mapLimit(ranges, 4, ([a, b]) =>
      rpc<RawLog[]>("eth_getLogs", [
        { address: registry, fromBlock: toHexQuantity(a), toBlock: toHexQuantity(b), topics: [[TOPIC_WITNESSED, TOPIC_VAULT_KEY]] },
      ]),
    );
    for (const log of parts.flat()) {
      if (log.topics[0] === TOPIC_WITNESSED) {
        witnesses++;
        if (log.topics[2]) accounts.add(log.topics[2].toLowerCase());
      } else if (log.topics[0] === TOPIC_VAULT_KEY) vaultKeys++;
    }
    saveCache({ registry, scannedTo: latest.toString(), witnesses, vaultKeys, accounts: [...accounts] });
    set({ witnesses, vaultKeys, accounts: accounts.size });
  } catch {
    /* keep the last counts; the next round retries */
  } finally {
    counting = false;
  }
}

function schedule() {
  clearTimeout(blockTimer);
  if (!listeners.size) return;
  blockTimer = setTimeout(() => {
    if (document.visibilityState === "visible") void pollBlock();
    else schedule();
  }, BLOCK_POLL_MS);
}

function scheduleCounts() {
  clearTimeout(countTimer);
  if (!listeners.size) return;
  countTimer = setTimeout(async () => {
    if (document.visibilityState === "visible") await countEvents();
    scheduleCounts();
  }, COUNT_POLL_MS);
}

function start() {
  const cache = loadCache();
  if (cache) set({ witnesses: cache.witnesses, vaultKeys: cache.vaultKeys, accounts: cache.accounts.length });
  void pollBlock().then(countEvents);
  scheduleCounts();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (listeners.size === 1) start();
  return () => {
    listeners.delete(cb);
    if (!listeners.size) {
      clearTimeout(blockTimer);
      clearTimeout(countTimer);
    }
  };
}

const getSnapshot = () => state;

export function usePulse(): Pulse {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
