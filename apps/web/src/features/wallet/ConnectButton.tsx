import { Wallet } from "lucide-react";
import { Button } from "../../ui";
import { AccountMenu } from "./AccountMenu";
import { useConnectUi } from "./ConnectProvider";
import { useWallet } from "./WalletProvider";

/** The header's wallet control: Connect, or the connected account. */
export function ConnectButton({ compact }: { compact?: boolean }) {
  const { status, account, disconnect } = useWallet();
  const { openConnect } = useConnectUi();
  if (status === "connected" && account) return <AccountMenu account={account} onDisconnect={disconnect} compact={compact} />;
  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={openConnect}
      loading={status === "connecting"}
      loadingLabel="Connecting…"
      iconLeft={<Wallet size={15} aria-hidden />}
    >
      Connect
    </Button>
  );
}
