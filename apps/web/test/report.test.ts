/**
 * The downloadable record of a check: it must state the verdict and the chain
 * facts behind it in unambiguous UTC, tell the reader how to repeat the check,
 * and never copy the email's body out of the browser.
 */
import { describe, expect, it } from "vitest";
import { analyzeDemo } from "../src/features/demo/demo";
import type { EvidenceCheck } from "../src/features/verify/checkEvidence";
import { reportFileName, type ReportInput, verificationReport } from "../src/features/verify/report";

const network: ReportInput["network"] = {
  label: "diana testnet",
  chainId: "qorechain-diana",
  evmChainId: 9800,
  evmRpc: "https://evm-testnet.qore.host",
  explorer: "https://explore.qore.network",
  registry: "0xe16cccd3e94e7932af8d016e30548eb2ed9d3b7f",
};
const tx = "0x8977577c44c6f10ca7d13fcff98a4bcb6fb5939b99440da42e78e67418e20b35" as const;
const checkedAt = new Date("2026-12-02T11:45:10.123Z");
const cutoffMs = Date.parse("2026-12-02T23:59:59Z");

async function demoCheck(overrides: Partial<EvidenceCheck> = {}): Promise<EvidenceCheck> {
  const demo = await analyzeDemo("original");
  return {
    email: demo.analysis,
    commitment: demo.commitment,
    dkimValid: demo.analysis.verification.status === "pass",
    witness: {
      found: true,
      witness: "0x0cb66f9bb7f5acf3aab10dd2544b60203bf739f6",
      blockNumber: 11123832n,
      timestamp: BigInt(Date.parse("2026-12-02T03:17:22Z") / 1000),
      dkimKeyHash: demo.analysis.evidence.dkimKeyHash,
      selectorHash: demo.analysis.evidence.selectorHash,
    },
    keyMatches: true,
    ...overrides,
  };
}

const report = (check: EvidenceCheck, extra: Partial<ReportInput> = {}) =>
  verificationReport({ check, cutoffMs, checkedAt, usedCarriedKey: true, network, ...extra });

describe("verification reports", () => {
  it("record an authentic check with the chain facts in UTC", async () => {
    const check = await demoCheck();
    const text = report(check, { txHash: tx, proofLink: `https://successaje.github.io/arq/verify#c=${check.commitment}&s=0x9d` });
    expect(text).toContain("Verdict: Authentic");
    expect(text).toContain("2026-12-02T11:45:10Z");
    expect(text).toContain("witnesses made on or before 2026-12-02T23:59:59Z");
    expect(text).toContain("northwind-labs.example (selector");
    expect(text).toContain(`Commitment:             ${check.commitment}`);
    expect(text).toContain("0x0cb66f9bb7f5acf3aab10dd2544b60203bf739f6");
    expect(text).toContain("2026-12-02T03:17:22Z (block 11123832)");
    expect(text).toContain(`https://explore.qore.network/tx/${tx}`);
    expect(text).toContain("Same key and selector:  yes");
    expect(text).toContain("carried in the proof link");
  });

  it("explain how to repeat the check, from the link or straight from the chain", async () => {
    const check = await demoCheck();
    const link = `https://successaje.github.io/arq/verify#c=${check.commitment}&s=0x9d`;
    const text = report(check, { proofLink: link });
    expect(text).toContain(link);
    expect(text).toContain(
      `cast call ${network.registry} "witnesses(bytes32)(address,uint64,uint64,bytes32,bytes32)" ${check.commitment} --rpc-url ${network.evmRpc}`,
    );
  });

  it("never copy the email's body", async () => {
    const check = await demoCheck();
    expect(check.email.summary.preview).toContain("delighted to offer you");
    expect(report(check)).not.toContain("delighted to offer you");
  });

  it("say plainly when there is no witness or the chain could not be read", async () => {
    const none = report(await demoCheck({ witness: undefined, keyMatches: false }));
    expect(none).toContain("Verdict: No witness found");
    expect(none).toContain("none recorded for this email and salt");
    expect(none).not.toContain("Witnessed by");

    const offline = report(await demoCheck({ witness: undefined, keyMatches: false, chainError: new Error("Failed to fetch") }));
    expect(offline).toContain("Verdict: Couldn't reach QoreChain");
    expect(offline).toContain("not checked: the registry could not be read");
  });

  it("are named after the witness and the day", async () => {
    const check = await demoCheck();
    expect(reportFileName(check, checkedAt)).toBe(`arq-check-${check.commitment.slice(2, 10)}-2026-12-02.txt`);
  });
});
