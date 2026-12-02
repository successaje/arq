import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Hex } from "viem";
import { config } from "../../lib/config";
import type { FriendlyError } from "../../lib/errors";
import { evmFromBech32, getQorex, waitForQorex } from "./qorex";

export type WalletStatus = "detecting" | "missing" | "disconnected" | "connecting" | "connected";

export interface Account {
  /** qor1… native address */
  native: string;
  /** 0x… EVM address (same 20 bytes) */
  evm: Hex;
  name?: string;
  canSignArbitrary: boolean;
}

interface WalletState {
  status: WalletStatus;
  account?: Account;
  error?: FriendlyError;
  connect: () => Promise<Account | undefined>;
  disconnect: () => void;
}

const WalletContext = createContext<WalletState | null>(null);
const REMEMBER = "arq.wallet.connected";
const EVM_CHAIN_HEX = `0x${config.evmChainId.toString(16)}`;

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>");
  return ctx;
}

function remembered(): boolean {
  try {
    return localStorage.getItem(REMEMBER) === "1";
  } catch {
    return false;
  }
}

function remember(on: boolean) {
  try {
    if (on) localStorage.setItem(REMEMBER, "1");
    else localStorage.removeItem(REMEMBER);
  } catch {
    /* private mode: just don't remember */
  }
}

async function ensureNetwork(): Promise<void> {
  const q = getQorex()!;
  const current = (await q.evm.request({ method: "eth_chainId" })) as string;
  if (current?.toLowerCase() === EVM_CHAIN_HEX) return;
  try {
    await q.evm.request({ method: "wallet_switchEthereumChain", params: [{ chainId: EVM_CHAIN_HEX }] });
  } catch {
    throw new Error("wrong network: QoreX is not on the QoreChain testnet");
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>("detecting");
  const [account, setAccount] = useState<Account>();
  const [error, setError] = useState<FriendlyError>();
  const connecting = useRef<Promise<Account | undefined> | null>(null);

  const connect = useCallback(async (): Promise<Account | undefined> => {
    if (connecting.current) return connecting.current;
    const run = (async () => {
      const q = getQorex();
      if (!q) {
        setStatus("missing");
        return undefined;
      }
      setStatus("connecting");
      setError(undefined);
      try {
        await q.native.enable(config.chainId);
        const key = await q.native.getKey(config.chainId);
        const [evmAccount] = (await q.evm.request({ method: "eth_requestAccounts" })) as Hex[];
        const evm = evmFromBech32(key.bech32Address);
        if (!evmAccount || evmAccount.toLowerCase() !== evm.toLowerCase()) {
          throw new Error("QoreX returned different accounts for its native and EVM providers. Select one account in QoreX and try again.");
        }
        await ensureNetwork();
        const acc: Account = {
          native: key.bech32Address,
          evm,
          name: key.name,
          canSignArbitrary: q.native.capabilities ? q.native.capabilities.includes("signArbitrary") : true,
        };
        setAccount(acc);
        setStatus("connected");
        remember(true);
        return acc;
      } catch (err) {
        // Loaded on demand: the error mapping pulls in the registry ABI and viem's client.
        const { describeError } = await import("../../lib/errors");
        setError(describeError(err));
        setStatus("disconnected");
        return undefined;
      } finally {
        connecting.current = null;
      }
    })();
    connecting.current = run;
    return run;
  }, []);

  const disconnect = useCallback(() => {
    remember(false);
    setAccount(undefined);
    setStatus(getQorex() ? "disconnected" : "missing");
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const found = await waitForQorex();
      if (!live) return;
      if (!found) return setStatus("missing");
      setStatus("disconnected");
      if (remembered()) void connect();
    })();
    return () => {
      live = false;
    };
  }, [connect]);

  // Follow account switches inside QoreX.
  useEffect(() => {
    const evm = getQorex()?.evm as unknown as { on?: (e: string, f: (a: unknown) => void) => void; removeListener?: (e: string, f: (a: unknown) => void) => void } | undefined;
    if (!evm?.on || status !== "connected") return;
    const onAccounts = () => void connect();
    evm.on("accountsChanged", onAccounts);
    evm.on("chainChanged", onAccounts);
    return () => {
      evm.removeListener?.("accountsChanged", onAccounts);
      evm.removeListener?.("chainChanged", onAccounts);
    };
  }, [status, connect]);

  const value = useMemo(() => ({ status, account, error, connect, disconnect }), [status, account, error, connect, disconnect]);
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}
