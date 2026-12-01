import { vaultKeyHash } from "@arq/core";
import { ExternalLink, Eye, Inbox, LogOut, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { Hex } from "viem";
import { RequireReady } from "../../features/onboarding/Setup";
import { RecoveryCode } from "../../features/vault/RecoveryCode";
import { useVault } from "../../features/vault/VaultProvider";
import { readPublishedVaultKeyHash, type WriteStage, writeVaultKey } from "../../features/wallet/registryWrites";
import { useWallet } from "../../features/wallet/WalletProvider";
import { config, explorerAddress, explorerTx } from "../../lib/config";
import { describeError, type FriendlyError } from "../../lib/errors";
import { formatDate } from "../../lib/format";
import { Button, Callout, Details, Dialog, Hash, Skeleton, Status, useToast } from "../../ui";
import styles from "./SettingsPage.module.css";

const STAGE: Record<WriteStage, string> = {
  preparing: "Preparing…",
  signing: "Approve the statement in QoreX…",
  checking: "Checking your signature…",
  submitting: "Approve the transaction in QoreX…",
  confirming: "Waiting for the block…",
};

function ReceiveSection() {
  const { account } = useWallet();
  const { vault } = useVault();
  const toast = useToast();
  const [published, setPublished] = useState<"loading" | "yes" | "no" | "other" | "unknown">("loading");
  const [stage, setStage] = useState<WriteStage>();
  const [error, setError] = useState<FriendlyError>();
  const [tx, setTx] = useState<Hex>();
  const mine = vault ? vaultKeyHash(vault.keys.mlkemPublicKey) : undefined;

  const refresh = useCallback(async () => {
    if (!account || !config.registry) return setPublished("unknown");
    try {
      const h = await readPublishedVaultKeyHash(account.evm);
      setPublished(/^0x0+$/.test(h) ? "no" : h.toLowerCase() === mine?.toLowerCase() ? "yes" : "other");
    } catch {
      setPublished("unknown");
    }
  }, [account, mine]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const publish = async () => {
    if (!account || !vault) return;
    setError(undefined);
    try {
      const r = await writeVaultKey(account, vault.keys.mlkemPublicKey, setStage);
      setTx(r.txHash);
      setPublished("yes");
      toast.show({ kind: "success", title: "Others can now send you sealed copies" });
    } catch (err) {
      setError(describeError(err));
    } finally {
      setStage(undefined);
    }
  };

  return (
    <section className={styles.section} aria-labelledby="receive-title">
      <div className={styles.sectionHead}>
        <h2 id="receive-title">Receive sealed copies</h2>
        {published === "loading" ? <Skeleton width={90} height={22} /> : published === "yes" ? <Status tone="pass">Published</Status> : published === "other" ? <Status tone="warn">Different key published</Status> : published === "no" ? <Status tone="neutral">Not published</Status> : null}
      </div>
      <p className={styles.lede}>
        Publish your vault's ML-KEM-1024 encryption key, signed with your ML-DSA-87 key, so lawyers, colleagues or anyone you
        work with can seal evidence to you. Only the key is published, never your vault.
      </p>
      {!config.registry ? (
        <Callout kind="info" title="Not available in this build">
          Publishing needs the Arq registry, which isn't configured here.
        </Callout>
      ) : published === "yes" ? (
        tx && (
          <a href={explorerTx(tx)} target="_blank" rel="noreferrer" className={styles.link}>
            View the transaction <ExternalLink size={14} aria-hidden />
          </a>
        )
      ) : (
        <>
          {published === "other" && (
            <Callout kind="warn" title="Your account published a different vault key">
              That happens after creating a new vault. Publish this one so new sealed copies reach this device.
            </Callout>
          )}
          {error && (
            <Callout kind="error" title={error.title}>
              {error.detail}
            </Callout>
          )}
          <div>
            <Button onClick={publish} loading={!!stage} loadingLabel={stage ? STAGE[stage] : undefined} iconLeft={<Inbox size={16} aria-hidden />}>
              Publish my vault key
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function VaultSection() {
  const { account } = useWallet();
  const { vault, forget } = useVault();
  const [reveal, setReveal] = useState(false);
  const [confirmForget, setConfirmForget] = useState(false);
  if (!vault) return null;
  return (
    <section className={styles.section} aria-labelledby="vault-title">
      <div className={styles.sectionHead}>
        <h2 id="vault-title">Vault on this device</h2>
        <Status tone="sealed">Created {formatDate(vault.createdAt)}</Status>
      </div>
      <p className={styles.lede}>Your recovery code restores this vault anywhere. Keep it private: it opens every copy sealed to you.</p>
      {reveal ? (
        <RecoveryCode code={vault.recoveryCode} account={account?.native} />
      ) : (
        <div>
          <Button variant="secondary" iconLeft={<Eye size={16} aria-hidden />} onClick={() => setReveal(true)}>
            Show recovery code
          </Button>
        </div>
      )}
      <div className={styles.danger}>
        <div>
          <p className={styles.dangerTitle}>Remove the vault from this device</p>
          <p className="muted">Your witnesses stay on QoreChain. You'll need the recovery code to open sealed copies here again.</p>
        </div>
        <Button variant="danger" iconLeft={<Trash2 size={16} aria-hidden />} onClick={() => setConfirmForget(true)}>
          Remove
        </Button>
      </div>
      <Dialog
        open={confirmForget}
        onClose={() => setConfirmForget(false)}
        title="Remove the vault from this device?"
        description="Only do this if you've saved the recovery code. Without it, the sealed copies on this device can't be opened again."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmForget(false)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                forget();
                setConfirmForget(false);
              }}
            >
              Remove vault
            </Button>
          </>
        }
      />
    </section>
  );
}

export function SettingsPage() {
  const { account, disconnect } = useWallet();
  return (
    <RequireReady intro="Connect QoreX and create your vault to manage them here.">
      <div className={`${styles.page} page-enter`}>
        <h1 className="display">Settings</h1>
        <section className={styles.section} aria-labelledby="account-title">
          <div className={styles.sectionHead}>
            <h2 id="account-title">Account</h2>
            <Status tone="pass">Post-quantum key ready</Status>
          </div>
          {account && (
            <Details
              rows={[
                { label: "Name in QoreX", value: account.name ?? "None" },
                { label: "Native address", value: <Hash value={account.native} head={12} tail={8} /> },
                {
                  label: "EVM address",
                  value: (
                    <a href={explorerAddress(account.evm)} target="_blank" rel="noreferrer">
                      <Hash value={account.evm} copy={false} />
                    </a>
                  ),
                },
                { label: "Network", value: `${config.networkLabel} (${config.chainId})` },
              ]}
            />
          )}
          <div>
            <Button variant="ghost" iconLeft={<LogOut size={16} aria-hidden />} onClick={disconnect}>
              Disconnect
            </Button>
          </div>
        </section>
        <VaultSection />
        <ReceiveSection />
      </div>
    </RequireReady>
  );
}
