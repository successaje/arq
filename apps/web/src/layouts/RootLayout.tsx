import { Outlet } from "react-router-dom";
import { ConnectProvider } from "../features/wallet/ConnectProvider";
import { WalletProvider } from "../features/wallet/WalletProvider";
import { MotionProvider } from "../ui";

/** Shared by the public site and the app: one wallet connection, one connect dialog. */
export function RootLayout() {
  return (
    <MotionProvider>
      <WalletProvider>
        <ConnectProvider>
          <Outlet />
        </ConnectProvider>
      </WalletProvider>
    </MotionProvider>
  );
}
