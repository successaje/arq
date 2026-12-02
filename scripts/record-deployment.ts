/**
 * pnpm arq:record-deployment
 *
 * Reads Foundry's broadcast of DeployArq on diana (chain 9800) and writes
 * deployments/diana.json: the public, committed record of where Arq lives.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, type Hex, http } from "viem";

const run = JSON.parse(readFileSync("contracts/broadcast/DeployArq.s.sol/9800/run-latest.json", "utf8")) as {
  transactions: { contractName?: string; contractAddress?: string; hash: Hex }[];
};
const tx = run.transactions.find((t) => t.contractName === "ArqRegistry");
if (!tx?.contractAddress) throw new Error("No ArqRegistry deployment in the latest broadcast.");

const client = createPublicClient({ transport: http("https://evm-testnet.qore.host") });
const receipt = await client.getTransactionReceipt({ hash: tx.hash });
const chainId = await client.readContract({
  address: tx.contractAddress as Hex,
  abi: [{ type: "function", name: "chainId", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] }],
  functionName: "chainId",
});

const record = {
  network: "qorechain-diana",
  evmChainId: 9800,
  ArqRegistry: {
    address: tx.contractAddress,
    deployTx: tx.hash,
    blockNumber: receipt.blockNumber.toString(),
    statementChainId: chainId,
    compiler: "solc 0.8.28, optimizer 200 runs",
  },
};
mkdirSync("deployments", { recursive: true });
writeFileSync("deployments/diana.json", `${JSON.stringify(record, null, 2)}\n`);
console.log(JSON.stringify(record, null, 2));
