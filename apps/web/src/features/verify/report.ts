/**
 * A plain-text record of one check on the public checker, for whoever has to
 * rely on it later: a lawyer, an investigator, a newsroom. It says what was
 * checked, what QoreChain returned and how anyone can repeat the check.
 *
 * It carries the email's headers as shown on screen, never its body. It is a
 * record, not evidence: the evidence is the email plus the witness on chain.
 */
import type { Hex } from "viem";
import type { EvidenceCheck } from "./checkEvidence";
import { describeVerdict } from "./verdictCopy";

export interface ReportNetwork {
  label: string;
  chainId: string;
  evmChainId: number;
  evmRpc: string;
  explorer: string;
  registry?: Hex;
}

export interface ReportInput {
  check: EvidenceCheck;
  /** The verifier's cutoff, ms since the epoch */
  cutoffMs: number;
  /** When the chain was read */
  checkedAt: Date;
  /** The DKIM key came with the proof link instead of from today's DNS */
  usedCarriedKey: boolean;
  /** A proof link that repeats this check with the same email */
  proofLink?: string;
  /** The witnessing transaction, when it could be looked up */
  txHash?: Hex;
  network: ReportNetwork;
}

/** ISO 8601 in UTC, to the second: unambiguous wherever the report is read. */
const utc = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
const row = (label: string, value: string) => `${`${label}:`.padEnd(24)}${value}`;

export function verificationReport(r: ReportInput): string {
  const { check, network } = r;
  const verdict = describeVerdict(check, r.cutoffMs);
  const { summary, evidence } = check.email;
  const from = summary.from.name && summary.from.address ? `${summary.from.name} <${summary.from.address}>` : (summary.from.address ?? summary.from.name ?? "(unknown)");
  const w = check.witness;

  const witness = check.chainError
    ? [row("Witness", "not checked: the registry could not be read")]
    : !w?.found
      ? [row("Witness", "none recorded for this email and salt")]
      : [
          row("Witness", "found"),
          row("Witnessed by", w.witness),
          row("Witnessed at", `${utc(Number(w.timestamp) * 1000)} (block ${w.blockNumber})`),
          ...(r.txHash ? [row("Transaction", `${network.explorer}/tx/${r.txHash}`)] : []),
          row("Same key and selector", check.keyMatches ? "yes" : "no"),
        ];

  const repeat = [
    ...(r.proofLink ? ["Open the proof link and add the same .eml file:", r.proofLink, ""] : []),
    ...(network.registry
      ? [
          "Or read the witness record straight from the chain (Foundry):",
          `cast call ${network.registry} "witnesses(bytes32)(address,uint64,uint64,bytes32,bytes32)" ${check.commitment} --rpc-url ${network.evmRpc}`,
          "",
        ]
      : []),
  ];

  return [
    "ARQ VERIFICATION REPORT",
    "",
    `Verdict: ${verdict.title}`,
    verdict.text,
    "",
    row("Checked at", utc(r.checkedAt.getTime())),
    row("Cutoff", `witnesses made on or before ${utc(r.cutoffMs)}`),
    "",
    "EMAIL",
    row("Subject", summary.subject),
    row("From", from),
    ...(summary.date ? [row("Date", summary.date)] : []),
    ...(summary.messageId ? [row("Message-ID", summary.messageId)] : []),
    row("DKIM signer", `${evidence.domain} (selector ${evidence.selector}, ${evidence.algorithm})`),
    row("DKIM signature", check.dkimValid ? "valid" : "invalid"),
    row("Signing key", r.usedCarriedKey ? "carried in the proof link" : "published in DNS at the time of this check"),
    row("Signing key hash", `${evidence.dkimKeyHash} (sha256 of p=)`),
    "",
    "WITNESS ON QORECHAIN",
    row("Network", `${network.label} (${network.chainId}, EVM chain ${network.evmChainId})`),
    ...(network.registry ? [row("Registry", network.registry)] : []),
    row("Commitment", check.commitment),
    ...witness,
    "",
    "REPEAT THIS CHECK",
    ...repeat,
    "This report records one check. The evidence is the email itself and its record on QoreChain: anyone holding both can repeat the check.",
    "",
  ].join("\n");
}

export function reportFileName(check: EvidenceCheck, checkedAt: Date): string {
  return `arq-check-${check.commitment.slice(2, 10)}-${checkedAt.toISOString().slice(0, 10)}.txt`;
}
