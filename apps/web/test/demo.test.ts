/**
 * The landing page and the checker's "Check the original / Check the forgery"
 * buttons must stay in step with what is actually on chain. The original's
 * salt, commitment and signed statement are recomputed here from the demo email
 * and the public demo vault, and compared with the record of the diana witness
 * (deployments/demo-witness.json, tx 0x8977577c…18e20b35).
 */
import { witnessStatement } from "@arq/core";
import type { Hex } from "viem";
import { describe, expect, it } from "vitest";
import witnessJson from "../../../deployments/demo-witness.json?raw";
import deploymentJson from "../../../deployments/diana.json?raw";
import { analyzeDemo, DEMO_DOMAIN } from "../src/features/demo/demo";
import { config } from "../src/lib/config";

const recorded = JSON.parse(witnessJson) as { commitment: Hex; salt: Hex; statement: string; signedBy: string };
const deployment = JSON.parse(deploymentJson) as {
  evmChainId: number;
  ArqRegistry: { address: Hex; blockNumber: string; statementChainId: string };
};

describe("the public demo", () => {
  it("recomputes the salt and commitment witnessed on diana from the demo email alone", async () => {
    const original = await analyzeDemo("original");
    expect(original.analysis.verification.status).toBe("pass");
    expect(original.analysis.evidence.domain).toBe(DEMO_DOMAIN);
    expect(recorded.signedBy).toBe(DEMO_DOMAIN);
    expect(original.salt).toBe(recorded.salt);
    expect(original.commitment).toBe(recorded.commitment);
  });

  it("rebuilds, byte for byte, the statement the witness signed with ML-DSA-87", async () => {
    const { analysis, commitment } = await analyzeDemo("original");
    const witness = /\|witness=(0x[0-9a-f]{40})\|/.exec(recorded.statement)?.[1] as Hex;
    const statement = witnessStatement({
      registry: deployment.ArqRegistry.address,
      witness,
      commitment,
      dkimKeyHash: analysis.evidence.dkimKeyHash,
      selectorHash: analysis.evidence.selectorHash,
      nonce: 0,
    });
    expect(statement).toBe(recorded.statement);
  });

  it("shows a forgery that DKIM accepts but whose commitment nobody witnessed", async () => {
    const [original, forged] = await Promise.all([analyzeDemo("original"), analyzeDemo("forged")]);
    expect(forged.analysis.verification.status).toBe("pass");
    expect(forged.analysis.evidence.dkimKeyHash).toBe(original.analysis.evidence.dkimKeyHash);
    expect(forged.commitment).not.toBe(recorded.commitment);
  });

  // A local .env may point the app at another registry on purpose.
  it.skipIf(!!import.meta.env.VITE_ARQ_REGISTRY)("points the app at the deployment on record by default", () => {
    expect(config.registry?.toLowerCase()).toBe(deployment.ArqRegistry.address.toLowerCase());
    expect(config.registryFromBlock).toBe(BigInt(deployment.ArqRegistry.blockNumber));
    expect(config.chainId).toBe(deployment.ArqRegistry.statementChainId);
    expect(config.evmChainId).toBe(deployment.evmChainId);
  });
});
