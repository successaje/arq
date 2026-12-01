/**
 * pnpm arq:register-kem
 *
 * Publishes the account's ML-KEM-1024 key in the on-chain KEM registry so
 * others (and Arq itself) can seal evidence to it. QoreX cannot do this yet:
 * websites may not request MsgRegisterKEMKey, and the wallet's own button is
 * "planned for the next version" (build.qorechain.io/faq). So: CLI.
 *
 * Reads QORE_MNEMONIC (and QORE_NETWORK) from contracts/.env. The KEM key is
 * derived with QoreSeal's wallet convention (deriveSealKeys, index 0), the same
 * one QoreX is expected to use, so the user's wallet can open the envelopes later.
 * The account needs its ML-DSA-87 key registered first (`pnpm --filter
 * @arq/contracts window register`).
 */
import { StargateClient } from "@cosmjs/stargate";
import { deriveSealKeys } from "@qorechain/qoreseal";
import { fetchKemKey } from "@qorechain/qoreseal/network";
import {
  deriveUnifiedAccount,
  EthNativeSigner,
  getNetwork,
  KEM_ALGORITHM_ML_KEM_1024,
  msg,
} from "@qorechain/sdk";

const mnemonic = process.env.QORE_MNEMONIC?.trim();
if (!mnemonic) {
  console.error("Set QORE_MNEMONIC in contracts/.env (a testnet-only account; never a key that holds real funds).");
  process.exit(1);
}
const net = getNetwork((process.env.QORE_NETWORK ?? "testnet") as "testnet" | "mainnet");
const rest = process.env.QORE_REST_URL?.trim() || net.endpoints.rest;
const rpc = process.env.QORE_RPC_URL?.trim() || net.endpoints.rpc;

const acc = await deriveUnifiedAccount(mnemonic, 0);
const keys = deriveSealKeys({ mnemonic, index: 0 });

const before = await fetchKemKey({ rest, address: acc.cosmos });
if (before.registered && before.publicKey && Buffer.from(before.publicKey).equals(Buffer.from(keys.mlkemPublicKey))) {
  console.log(`${acc.cosmos} already publishes this ML-KEM-1024 key (height ${before.registeredHeight}).`);
  process.exit(0);
}

const accRes = await fetch(`${rest}/cosmos/auth/v1beta1/accounts/${acc.cosmos}`);
if (!accRes.ok) throw new Error(`account query failed: HTTP ${accRes.status} (fund the account from the faucet first)`);
const body = (await accRes.json()) as { account?: Record<string, unknown> };
const base = (body.account?.base_account ?? body.account ?? {}) as Record<string, string>;

const signer = new EthNativeSigner(acc, { signMode: "hybrid", rest });
const transport = await StargateClient.connect(rpc);
try {
  const res = await signer.signAndBroadcast(transport, {
    chainId: net.chainId!,
    accountNumber: BigInt(base.account_number ?? "0"),
    sequence: BigInt(base.sequence ?? "0"),
    fee: { amount: [{ denom: "uqor", amount: "100000" }], gas: "800000" },
    messages: [
      msg.pqc.registerKemKey({
        sender: acc.cosmos,
        algorithmId: KEM_ALGORITHM_ML_KEM_1024,
        publicKey: keys.mlkemPublicKey,
      }),
    ],
  });
  console.log(`MsgRegisterKEMKey: ${res.transactionHash} (code ${res.code})`);
} finally {
  transport.disconnect();
}
// TODO(C2): also produce and publish the signed QoreSeal recipient card (X25519 key)
// so senders can use hybrid mode (ML-KEM-1024 + X25519) instead of mlkem-only.
