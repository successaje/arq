import { createContext, lazy, type ReactNode, Suspense, useCallback, useContext, useMemo, useState } from "react";

const ConnectDialog = lazy(() => import("./ConnectDialog").then((m) => ({ default: m.ConnectDialog })));

interface ConnectUi {
  /** Open the connect dialog (connects straight away when QoreX is present). */
  openConnect: () => void;
}

const Ctx = createContext<ConnectUi | null>(null);

export function useConnectUi(): ConnectUi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useConnectUi must be used inside <ConnectProvider>");
  return c;
}

/** One connect dialog for the whole app, loaded the first time someone asks for it. */
export function ConnectProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  const openConnect = useCallback(() => {
    setRequested(true);
    setOpen(true);
  }, []);
  const value = useMemo(() => ({ openConnect }), [openConnect]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {requested && (
        <Suspense fallback={null}>
          <ConnectDialog open={open} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </Ctx.Provider>
  );
}
