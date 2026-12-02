/**
 * The witness flow as an explicit state machine:
 *   idle → analyzing → review → witnessing(stage) → done
 *                         ↘ blocked (can't witness: unsigned, invalid, key gone)
 *   witnessing → failed(stage, error) → witnessing (retry)
 */
import {
  type AnalyzedEmail,
  type ArqBundleV1,
  analyzeEmail,
  bytesToBase64,
  commitmentFor,
  DkimKeyNotFoundError,
  NoDkimSignatureError,
  saltFor,
  sealBundle,
} from "@arq/core";
import { useCallback, useRef, useState } from "react";
import type { Hex } from "viem";
import { findWitnessTx, readWitness, registryAddress, type WitnessRecord } from "../../lib/chain";
import { config } from "../../lib/config";
import { describeError, type FriendlyError } from "../../lib/errors";
import { type EvidenceRecord, getRecord, saveRecord } from "../records/store";
import { resolveRecipient } from "../records/recipients";
import { sampleKeyFor } from "../demo/sampleKeys";
import type { Vault } from "../vault/VaultProvider";
import type { Account } from "../wallet/WalletProvider";
import { type WriteStage, writeWitness } from "../wallet/registryWrites";

export type Stage = "seal" | WriteStage;
export const STAGES: Stage[] = ["seal", "preparing", "signing", "checking", "submitting", "confirming"];

export type Phase =
  | { kind: "idle" }
  | { kind: "analyzing"; fileName: string }
  | { kind: "blocked"; fileName: string; title: string; detail: string; email?: AnalyzedEmail }
  | { kind: "review"; email: AnalyzedEmail; salt: Hex; commitment: Hex; existing?: EvidenceRecord; onChain?: WitnessRecord }
  | { kind: "witnessing"; email: AnalyzedEmail; salt: Hex; commitment: Hex; stage: Stage }
  | { kind: "failed"; email: AnalyzedEmail; salt: Hex; commitment: Hex; stage: Stage; error: FriendlyError; recipientError?: string }
  | { kind: "done"; record: EvidenceRecord };

function buildRecord(args: {
  account: Account;
  email: AnalyzedEmail;
  salt: Hex;
  commitment: Hex;
  sealed: EvidenceRecord["sealed"];
  sharedWith: string[];
  witnessedAt: number;
  blockNumber: bigint;
  txHash: Hex;
}): EvidenceRecord {
  const { email } = args;
  return {
    commitment: args.commitment,
    salt: args.salt,
    account: args.account.evm,
    chainId: config.chainId,
    registry: registryAddress(),
    subject: email.summary.subject,
    fromName: email.summary.from.name,
    fromAddress: email.summary.from.address,
    domain: email.evidence.domain,
    selector: email.evidence.selector,
    algorithm: email.evidence.algorithm,
    emailDate: email.summary.date,
    dkimKeyHash: email.evidence.dkimKeyHash,
    selectorHash: email.evidence.selectorHash,
    dkimKeyRecord: email.key.raw,
    witnessedAt: args.witnessedAt,
    blockNumber: args.blockNumber.toString(),
    txHash: args.txHash,
    sealed: args.sealed,
    sharedWith: args.sharedWith,
    createdAt: Date.now(),
  };
}

function bundleFor(account: Account, email: AnalyzedEmail, salt: Hex, commitment: Hex): ArqBundleV1 {
  return {
    kind: "arq-bundle",
    version: 1,
    chainId: config.chainId,
    registry: registryAddress(),
    commitment,
    salt,
    emlBase64: bytesToBase64(email.raw),
    evidence: email.evidence,
    dkimKeyRecord: email.key.raw,
    subject: email.summary.subject,
    from: email.summary.from.address,
    witnessedBy: account.evm,
  };
}

export function useWitnessFlow(account: Account | undefined, vault: Vault | null | undefined) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const run = useRef(0);

  const reset = useCallback(() => {
    run.current++;
    setPhase({ kind: "idle" });
  }, []);

  const choose = useCallback(
    async (file: File) => {
      if (!vault) return;
      const id = ++run.current;
      setPhase({ kind: "analyzing", fileName: file.name });
      try {
        if (file.size > 25 * 1024 * 1024) throw new RangeError("too large");
        const bytes = new Uint8Array(await file.arrayBuffer());
        // The fictional demo sender's keys ship with Arq; every other key comes from DNS.
        const sampleKey = sampleKeyFor(bytes);
        const email = await analyzeEmail(bytes, sampleKey ? { key: sampleKey } : {});
        if (id !== run.current) return;
        if (email.verification.status !== "pass") {
          return setPhase({
            kind: "blocked",
            fileName: file.name,
            email,
            title: "This email's signature doesn't check out",
            detail: `${email.verification.reason ?? "DKIM verification failed."} Arq only witnesses emails exactly as the sender signed them. Download the original message again rather than a forward or an edited copy.`,
          });
        }
        const salt = saltFor(vault.seed, email.signature.signature);
        const commitment = commitmentFor({ salt, dkimSignature: email.signature.signature });
        const existing = await getRecord(commitment);
        let onChain: WitnessRecord | undefined;
        if (!existing && config.registry) {
          // Witnessed from another device with the same vault?
          const w = await readWitness(commitment).catch(() => undefined);
          if (w?.found) onChain = w;
        }
        if (id !== run.current) return;
        setPhase({ kind: "review", email, salt, commitment, existing, onChain });
      } catch (err) {
        if (id !== run.current) return;
        const known =
          err instanceof NoDkimSignatureError
            ? { title: "This email isn't signed", detail: err.message }
            : err instanceof DkimKeyNotFoundError
              ? {
                  title: "The sender no longer publishes this signing key",
                  detail: "Domains rotate their DKIM keys, so older emails can't be checked against DNS any more. Arq can only witness emails whose key is still published.",
                }
              : err instanceof RangeError
                ? { title: "That file is too large", detail: "Arq accepts emails up to 25 MB. Try the message without large attachments." }
                : /JSON|DNS lookup|fetch/i.test(String(err))
                  ? { title: "Couldn't look up the sender's key", detail: "The DNS lookup failed. Check your connection and try again." }
                  : { title: "That doesn't look like an email file", detail: "Choose a .eml file. In most mail apps: open the message, then Download or Save as… .eml." };
        setPhase({ kind: "blocked", fileName: file.name, ...known });
      }
    },
    [vault],
  );

  const witness = useCallback(
    async (recipients: string[]) => {
      if (!account || !vault) return;
      const current = phase;
      if (current.kind !== "review" && current.kind !== "failed") return;
      const { email, salt, commitment } = current;
      let stage: Stage = "seal";
      const at = (s: Stage) => {
        stage = s;
        setPhase({ kind: "witnessing", email, salt, commitment, stage: s });
      };
      try {
        at("seal");
        const resolved = await Promise.all(recipients.map((r) => resolveRecipient(r)));
        const sealed = sealBundle(bundleFor(account, email, salt, commitment), [vault.keys, ...resolved]);
        const result = await writeWitness(account, { commitment, dkimKeyHash: email.evidence.dkimKeyHash, selectorHash: email.evidence.selectorHash }, at);
        const record = buildRecord({
          account,
          email,
          salt,
          commitment,
          sealed,
          sharedWith: resolved.map((r) => r.native),
          witnessedAt: Number(result.timestamp) * 1000,
          blockNumber: result.blockNumber,
          txHash: result.txHash,
        });
        await saveRecord(record);
        setPhase({ kind: "done", record });
      } catch (err) {
        const isRecipient = (err as Error)?.name === "RecipientError";
        setPhase({
          kind: "failed",
          email,
          salt,
          commitment,
          stage,
          error: isRecipient
            ? { code: "unknown", retry: false, title: "One recipient can't receive sealed copies yet", detail: (err as Error).message }
            : describeError(err),
          recipientError: isRecipient ? (err as Error).message : undefined,
        });
      }
    },
    [account, vault, phase],
  );

  /** Save an email witnessed from another device to this one (no transaction needed). */
  const adopt = useCallback(async () => {
    if (!account || !vault || phase.kind !== "review" || !phase.onChain) return;
    const { email, salt, commitment, onChain } = phase;
    const sealed = sealBundle(bundleFor(account, email, salt, commitment), [vault.keys]);
    const txHash = await findWitnessTx(commitment, onChain.blockNumber).catch(() => undefined);
    const record = buildRecord({
      account,
      email,
      salt,
      commitment,
      sealed,
      sharedWith: [],
      witnessedAt: Number(onChain.timestamp) * 1000,
      blockNumber: onChain.blockNumber,
      txHash: txHash ?? ("0x" as Hex),
    });
    await saveRecord(record);
    setPhase({ kind: "done", record });
  }, [account, vault, phase]);

  return { phase, choose, witness, adopt, reset };
}
