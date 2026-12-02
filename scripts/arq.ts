/**
 * pnpm arq <command>: Arq from the terminal, for automation and operators.
 *
 *   status                         account, post-quantum key, EVM window, balance, registry
 *   window [--blocks N] [--txs N]  open an EVM window scoped to the Arq registry only
 *   witness <file.eml> [--vault ARQ1-…] [--demo] [--key-file record.txt]
 *                                  witness an email (same pipeline and statement as the web app)
 *   check <file.eml> --salt 0x… [--key-file record.txt]
 *                                  check an email's witness
 *
 * Reads QORE_MNEMONIC (a TESTNET-ONLY account) from contracts/.env, and the
 * registry from ARQ_REGISTRY / deployments/diana.json.
 */
import { existsSync, readFileSync } from "node:fs";
import { StargateClient } from "@cosmjs/stargate";
import {
  analyzeEmail,
  commitmentFor,
  parseDkimKeyRecord,
  saltFor,
  seedFromRecoveryCode,
  witnessStatement,
} from "@arq/core";
import { classicalKeyFromPrivate, signMessage } from "@qorechain/qoresign";
import { deriveUnifiedAccount, EthNativeSigner, fetchEvmWindow, fetchPqcStatus, getNetwork, openEvmWindowMsg } from "@qorechain/sdk";
import { createPublicClient, createWalletClient, type Hex, hexToBytes, http, parseAbi, sha256, stringToBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const net = getNetwork("testnet");
const REST = process.env.QORE_REST_URL ?? net.endpoints.rest;
const RPC = process.env.QORE_RPC_URL ?? net.endpoints.rpc;
const EVM_RPC = process.env.ARQ_EVM_RPC ?? "https://evm-testnet.qore.host";
const CHAIN_ID = net.chainId!;

const abi = parseAbi([
  "function witness(bytes32 commitment, bytes32 dkimKeyHash, bytes32 selectorHash, bytes mldsaSignature)",
  "function witnesses(bytes32) view returns (address witness, uint64 blockNumber, uint64 timestamp, bytes32 dkimKeyHash, bytes32 selectorHash)",
  "function nonces(address) view returns (uint256)",
]);

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function registry(): Hex {
  const fromEnv = process.env.ARQ_REGISTRY;
  if (fromEnv) return fromEnv as Hex;
  if (existsSync("deployments/diana.json")) return JSON.parse(readFileSync("deployments/diana.json", "utf8")).ArqRegistry.address;
  throw new Error("No registry: set ARQ_REGISTRY or deploy first (deployments/diana.json).");
}

async function account() {
  const env = existsSync("contracts/.env") ? readFileSync("contracts/.env", "utf8") : "";
  const mnemonic = process.env.QORE_MNEMONIC ?? env.match(/^QORE_MNEMONIC=(.+)$/m)?.[1]?.trim();
  if (!mnemonic) throw new Error("Set QORE_MNEMONIC (testnet-only) in contracts/.env.");
  return deriveUnifiedAccount(mnemonic, 0);
}

const publicClient = createPublicClient({ transport: http(EVM_RPC) });

async function status() {
  const acc = await account();
  const pqc = await fetchPqcStatus({ rest: REST, address: acc.cosmos });
  const w = await fetchEvmWindow({ rest: REST, address: acc.cosmos });
  const bal = await publicClient.getBalance({ address: acc.evm as Hex });
  console.log(`account   ${acc.cosmos}  ${acc.evm}`);
  console.log(`balance   ${Number(bal) / 1e18} QOR`);
  console.log(`pqc key   ${pqc.registered ? `registered, possession ${pqc.possessionProven ? "proven" : "NOT proven"}` : "not registered"}`);
  console.log(`window    ${JSON.stringify(w, (_, v) => (typeof v === "bigint" ? v.toString() : v))}`);
  try {
    console.log(`registry  ${registry()}`);
  } catch (e) {
    console.log(`registry  ${(e as Error).message}`);
  }
}

async function openWindow() {
  const acc = await account();
  const target = registry();
  const blocks = BigInt(arg("blocks") ?? "17280");
  const maxTxs = BigInt(arg("txs") ?? "100");
  // Each tx may consume value + gasLimit × feeCap; size for 1.5M gas at 250 gwei, in uqor (18 → 6 decimals).
  const perTx = (1_500_000n * 250_000_000_000n) / 1_000_000_000_000n;
  const msg = openEvmWindowMsg({ sender: acc.cosmos, blocks, maxTxs, maxValue: perTx * maxTxs, allowedTargets: [target] });
  const res = await fetch(`${REST}/cosmos/auth/v1beta1/accounts/${acc.cosmos}`);
  const body = (await res.json()) as { account?: Record<string, unknown> };
  const base = (body.account?.base_account ?? body.account ?? {}) as Record<string, string>;
  const signer = new EthNativeSigner(acc, { signMode: "hybrid", rest: REST });
  const transport = await StargateClient.connect(RPC);
  try {
    const r = await signer.signAndBroadcast(transport, {
      chainId: CHAIN_ID,
      accountNumber: BigInt(base.account_number ?? "0"),
      sequence: BigInt(base.sequence ?? "0"),
      fee: { amount: [{ denom: "uqor", amount: "100000" }], gas: "800000" },
      messages: [msg],
    });
    console.log(`window opened for ${target}: ${r.transactionHash} (code ${r.code}); ${blocks} blocks, ${maxTxs} txs`);
  } finally {
    transport.disconnect();
  }
}

function vaultSeed(): Uint8Array {
  if (process.argv.includes("--demo")) return sha256(stringToBytes("arq-public-demo-vault-v1"), "bytes");
  const code = arg("vault");
  if (!code) throw new Error("Pass --vault ARQ1-… (your recovery code) or --demo.");
  return seedFromRecoveryCode(code);
}

async function emailFromArgs(file: string) {
  const keyFile = arg("key-file");
  const key = keyFile ? parseDkimKeyRecord(readFileSync(keyFile, "utf8").trim()) : undefined;
  const email = await analyzeEmail(new Uint8Array(readFileSync(file)), key ? { key } : {});
  if (email.verification.status !== "pass") throw new Error(`DKIM ${email.verification.status}: ${email.verification.reason}`);
  return email;
}

async function witnessCmd(file: string) {
  const acc = await account();
  const reg = registry();
  const email = await emailFromArgs(file);
  const salt = saltFor(vaultSeed(), email.signature.signature);
  const commitment = commitmentFor({ salt, dkimSignature: email.signature.signature });
  const existing = await publicClient.readContract({ address: reg, abi, functionName: "witnesses", args: [commitment] });
  if (existing[0] !== "0x0000000000000000000000000000000000000000") {
    console.log(JSON.stringify({ alreadyWitnessed: true, commitment, salt, witness: existing[0], timestamp: existing[2].toString() }, null, 2));
    return;
  }
  const nonce = await publicClient.readContract({ address: reg, abi, functionName: "nonces", args: [acc.evm as Hex] });
  const statement = witnessStatement({
    registry: reg,
    witness: acc.evm as Hex,
    commitment,
    dkimKeyHash: email.evidence.dkimKeyHash,
    selectorHash: email.evidence.selectorHash,
    nonce,
  });
  const sig = signMessage({
    chainId: CHAIN_ID,
    signer: acc.cosmos,
    data: statement,
    classicalKey: classicalKeyFromPrivate(hexToBytes(acc.privateKey as Hex), "eth_secp256k1"),
    pqKey: { secretKey: acc.pqc.secretKey },
  });
  const mldsa = `0x${Buffer.from(sig.pq!.signature, "base64").toString("hex")}` as Hex;
  const wallet = createWalletClient({ account: privateKeyToAccount(acc.privateKey as Hex), transport: http(EVM_RPC) });
  const chain = { id: 9800, name: "diana", nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 }, rpcUrls: { default: { http: [EVM_RPC] } } } as const;
  const { request } = await publicClient.simulateContract({
    account: wallet.account,
    address: reg,
    abi,
    functionName: "witness",
    args: [commitment, email.evidence.dkimKeyHash, email.evidence.selectorHash, mldsa],
  });
  const txHash = await wallet.writeContract({ ...request, chain });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
  console.log(
    JSON.stringify(
      {
        subject: email.summary.subject,
        signedBy: email.evidence.domain,
        commitment,
        salt,
        statement,
        mldsaSignatureBytes: (mldsa.length - 2) / 2,
        txHash,
        status: receipt.status,
        blockNumber: receipt.blockNumber.toString(),
        gasUsed: receipt.gasUsed.toString(),
        witnessedAt: new Date(Number(block.timestamp) * 1000).toISOString(),
      },
      null,
      2,
    ),
  );
}

async function checkCmd(file: string) {
  const salt = arg("salt") as Hex | undefined;
  if (!salt) throw new Error("Pass --salt 0x…");
  const email = await emailFromArgs(file);
  const commitment = commitmentFor({ salt, dkimSignature: email.signature.signature });
  const w = await publicClient.readContract({ address: registry(), abi, functionName: "witnesses", args: [commitment] });
  const found = w[0] !== "0x0000000000000000000000000000000000000000";
  console.log(
    JSON.stringify(
      {
        commitment,
        witnessed: found,
        witness: found ? w[0] : undefined,
        witnessedAt: found ? new Date(Number(w[2]) * 1000).toISOString() : undefined,
        keyMatches: found ? w[3].toLowerCase() === email.evidence.dkimKeyHash.toLowerCase() : undefined,
      },
      null,
      2,
    ),
  );
}

const [cmd, file] = process.argv.slice(2);
const run: Record<string, () => Promise<void>> = {
  status,
  window: openWindow,
  witness: () => witnessCmd(file!),
  check: () => checkCmd(file!),
};
if (!cmd || !run[cmd] || ((cmd === "witness" || cmd === "check") && !file)) {
  console.error("Usage: pnpm arq status | window | witness <file.eml> [--vault ARQ1-…|--demo] [--key-file f] | check <file.eml> --salt 0x…");
  process.exit(1);
}
run[cmd]!().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
