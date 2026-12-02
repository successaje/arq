/**
 * Local record store (IndexedDB). QoreChain is the source of truth for WHETHER
 * something was witnessed; this store keeps what only the owner should see:
 * the subject, the sender and the sealed copy.
 */
import type { ArqSealedFileV1 } from "@arq/core";
import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { Hex } from "viem";

export interface EvidenceRecord {
  commitment: Hex;
  /** Derived from the vault; with the email it re-proves the witness. Local only. */
  salt: Hex;
  /** Witnessing account, lowercase 0x */
  account: string;
  chainId: string;
  registry: Hex;
  subject: string;
  fromName?: string;
  fromAddress?: string;
  domain: string;
  selector: string;
  algorithm: string;
  /** Date header of the email, ISO */
  emailDate?: string;
  dkimKeyHash: Hex;
  selectorHash: Hex;
  /** The DKIM key record at witness time (public). Carried in proof links. */
  dkimKeyRecord?: string;
  /** Witness block time, ms */
  witnessedAt: number;
  blockNumber: string;
  txHash: Hex;
  sealed: ArqSealedFileV1;
  /** Addresses the copy was sealed to besides the owner's vault */
  sharedWith: string[];
  createdAt: number;
}

interface ArqDB extends DBSchema {
  records: {
    key: string;
    value: EvidenceRecord;
    indexes: { byAccount: string };
  };
}

let dbPromise: Promise<IDBPDatabase<ArqDB>> | undefined;

function db() {
  dbPromise ??= openDB<ArqDB>("arq", 1, {
    upgrade(d) {
      const store = d.createObjectStore("records", { keyPath: "commitment" });
      store.createIndex("byAccount", "account");
    },
  });
  return dbPromise;
}

export async function saveRecord(r: EvidenceRecord): Promise<void> {
  await (await db()).put("records", { ...r, account: r.account.toLowerCase(), commitment: r.commitment.toLowerCase() as Hex });
}

export async function getRecord(commitment: string): Promise<EvidenceRecord | undefined> {
  return (await db()).get("records", commitment.toLowerCase());
}

export async function listRecords(account: string): Promise<EvidenceRecord[]> {
  const rows = await (await db()).getAllFromIndex("records", "byAccount", account.toLowerCase());
  return rows.sort((a, b) => b.witnessedAt - a.witnessedAt);
}

export async function deleteRecord(commitment: string): Promise<void> {
  await (await db()).delete("records", commitment.toLowerCase());
}
