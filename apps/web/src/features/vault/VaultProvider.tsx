/**
 * The vault lives on this device, per account: a 32-byte seed whose recovery
 * code the user saves. Everything else (ML-KEM keys, salts) derives from it.
 * Stored in localStorage: it is a convenience copy of what the user backed up.
 */
import { generateVaultSeed, recoveryCodeFromSeed, seedFromRecoveryCode, vaultSealKeys } from "@arq/core";
import type { SealKeyPair } from "@qorechain/qoreseal";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { bytesToHex, type Hex, hexToBytes } from "viem";
import { useWallet } from "../wallet/WalletProvider";

interface StoredVault {
  v: 1;
  seed: Hex;
  createdAt: number;
  backedUp: boolean;
}

export interface Vault {
  seed: Uint8Array;
  keys: SealKeyPair;
  recoveryCode: string;
  createdAt: number;
  backedUp: boolean;
}

interface VaultState {
  /** undefined while loading; null when this device has no vault for the account */
  vault: Vault | null | undefined;
  create: () => Vault;
  restore: (code: string) => Vault;
  confirmBackup: () => void;
  forget: () => void;
}

const VaultContext = createContext<VaultState | null>(null);
const key = (evm: string) => `arq.vault.v1.${evm.toLowerCase()}`;

export function useVault(): VaultState {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error("useVault must be used inside <VaultProvider>");
  return ctx;
}

function load(evm: string): StoredVault | null {
  try {
    const raw = localStorage.getItem(key(evm));
    return raw ? (JSON.parse(raw) as StoredVault) : null;
  } catch {
    return null;
  }
}

function save(evm: string, v: StoredVault) {
  localStorage.setItem(key(evm), JSON.stringify(v));
}

function hydrate(s: StoredVault): Vault {
  const seed = hexToBytes(s.seed);
  return { seed, keys: vaultSealKeys(seed), recoveryCode: recoveryCodeFromSeed(seed), createdAt: s.createdAt, backedUp: s.backedUp };
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const { account } = useWallet();
  const evm = account?.evm;
  const [stored, setStored] = useState<StoredVault | null | undefined>(undefined);

  useEffect(() => {
    setStored(evm ? load(evm) : undefined);
  }, [evm]);

  const vault = useMemo(() => (stored ? hydrate(stored) : stored), [stored]);

  const put = useCallback(
    (s: StoredVault) => {
      if (!evm) throw new Error("Connect QoreX first.");
      save(evm, s);
      setStored(s);
      return hydrate(s);
    },
    [evm],
  );

  const create = useCallback(() => put({ v: 1, seed: bytesToHex(generateVaultSeed()), createdAt: Date.now(), backedUp: false }), [put]);
  const restore = useCallback(
    (code: string) => put({ v: 1, seed: bytesToHex(seedFromRecoveryCode(code)), createdAt: Date.now(), backedUp: true }),
    [put],
  );
  const confirmBackup = useCallback(() => {
    if (stored) put({ ...stored, backedUp: true });
  }, [stored, put]);
  const forget = useCallback(() => {
    if (!evm) return;
    localStorage.removeItem(key(evm));
    setStored(null);
  }, [evm]);

  const value = useMemo(() => ({ vault, create, restore, confirmBackup, forget }), [vault, create, restore, confirmBackup, forget]);
  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}
