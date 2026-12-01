/**
 * pnpm arq:reverify [pilot/witnesses.json]
 *
 * Re-reads every recorded witness from the chain, so judges (and anyone) can
 * rerun our "real use" numbers. File format:
 *   [{ "commitment": "0x…", "txHash": "0x…", "label": "s1 outside user" }]
 *
 * Needs ARQ_REGISTRY (and optionally ARQ_EVM_RPC) in the environment.
 */
import { existsSync, readFileSync } from "node:fs";
import { createPublicClient, type Hex, http, parseAbi } from "viem";

const file = process.argv[2] ?? "pilot/witnesses.json";
const registry = process.env.ARQ_REGISTRY as Hex | undefined;
const rpc = process.env.ARQ_EVM_RPC ?? "https://evm-testnet.qore.host";
if (!registry) {
  console.error("Set ARQ_REGISTRY to the deployed ArqRegistry address.");
  process.exit(1);
}
if (!existsSync(file)) {
  console.error(`No ${file} yet. Add witnesses as the pilot runs.`);
  process.exit(1);
}

const abi = parseAbi([
  "function witnesses(bytes32) view returns (address witness, uint64 blockNumber, uint64 timestamp, bytes32 dkimKeyHash, bytes32 selectorHash)",
]);
const client = createPublicClient({ transport: http(rpc) });
const rows = JSON.parse(readFileSync(file, "utf8")) as { commitment: Hex; txHash?: Hex; label?: string }[];

let ok = 0;
for (const row of rows) {
  const [witness, blockNumber, timestamp] = await client.readContract({
    address: registry,
    abi,
    functionName: "witnesses",
    args: [row.commitment],
  });
  const found = witness !== "0x0000000000000000000000000000000000000000";
  if (found) ok++;
  console.log(
    `${found ? "PASS" : "FAIL"}  ${row.commitment}  ${found ? `witness ${witness} block ${blockNumber} t=${timestamp}` : "not witnessed"}  ${row.label ?? ""}`,
  );
}
console.log(`\n${ok} of ${rows.length} witnesses found on chain.`);
if (ok !== rows.length) process.exitCode = 1;
