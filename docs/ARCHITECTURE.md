# Architecture

Arq has no backend. A static web app (React, Vite), a shared TypeScript core, and one contract on QoreChain's EVM lane. Everything that touches email content runs in the user's browser.

```
┌──────────────────────── browser ─────────────────────────┐        ┌──────────── QoreChain (diana) ───────────┐
│  apps/web                                                │        │                                          │
│   ├─ features/witness   drop .eml → review → witness     │  read  │  ArqRegistry (EVM)                       │
│   ├─ features/verify    public checker, verdicts         │◀──────▶│   ├─ pqcKeyStatus 0x…0a02  (precompile)  │
│   ├─ features/vault     recovery code, ML-KEM keys       │  write │   ├─ pqcVerify    0x…0a01  (precompile)  │
│   ├─ features/records   IndexedDB records, sharing       │ (QoreX)│   └─ events: Witnessed, KeySighted,      │
│   └─ features/wallet    QoreX: native + EVM providers    │        │             VaultKeyPublished           │
│                                                          │        │  x/pqc KEM registry (REST, read only)    │
│  packages/core  (@arq/core, also used by the CLI)        │        └──────────────────────────────────────────┘
│   DKIM verify · commitments · statements · vault · seal  │
└──────────────────────────────────────────────────────────┘   DNS-over-HTTPS (Cloudflare, then Google) for DKIM keys
```

## Packages

| Path | What it is |
| --- | --- |
| `contracts/` | `ArqRegistry`, `ArqStatements`, Foundry tests, the deploy script, the EVM-window helper |
| `packages/core/` | Network-free logic shared by the web app and the CLI. Only exception: DNS-over-HTTPS key lookups. |
| `apps/web/` | The product: landing, public checker, app (vault, witness, record, open, settings) |
| `scripts/` | `arq` CLI, demo fixtures, deployment recorder, verification helpers |

## The witness, step by step

1. **Parse and verify DKIM** (`@arq/core` `analyzeEmail`).
   - Pick the signature aligned with `From:`.
   - Fetch `<selector>._domainkey.<domain>` over DNS-over-HTTPS: Cloudflare first, then Google if Cloudflare can't answer (unreachable, HTTP error, SERVFAIL). NXDOMAIN, or a record without `p=`, is final.
   - Canonicalise per RFC 6376 and verify with WebCrypto (RSA) or noble (Ed25519).
2. **Derive the salt from the vault**: `HMAC(HKDF(seed, "arq-salt-v1"), sha256(b=))`. The same email always gets the same salt from the same vault, so proofs can be re-derived and duplicates are detected.
3. **Commitment**: `keccak256("arq-commit-v1" ‖ salt ‖ sha256(b=))`. This commits to the DKIM *signature*: it is stable across re-exports, and a forgery needs a new one.
4. **Seal a private copy**: a bundle `{eml, salt, evidence, dkimKeyRecord}` encrypted with QoreSeal in `mlkem` mode (ML-KEM-1024 + AES-256-GCM). Recipients: the owner's vault key, plus any recipients whose keys the chain vouches for. The commitment is the associated data.
5. **Statement**: `arq-v1|registry=…|witness=…|commitment=…|dkimKey=…|selector=…|nonce=…`. QoreX `signArbitrary` signs `qorechain-msg-v1|<chainId>|<statement>` with ML-DSA-87 (plus ADR-36).
6. **Pre-check**: `verifyMessageWithChain` checks both signature layers against the key the chain holds and requires `possessionProven`.
7. **Simulate, then send** `ArqRegistry.witness(commitment, dkimKeyHash, selectorHash, mldsaSig)` through QoreX's EVM provider. QoreX opens a scoped EVM window if needed.
8. **On chain**:
   - `pqcKeyStatus(msg.sender)` must be registered, ML-DSA-87 and possession-proven.
   - `pqcVerify(pubkey, sig, signedBytes)` must return true.
   - The record is stored, the nonce consumed, and the first sighting of the DKIM key noted.
9. **Record locally**: IndexedDB stores the subject, sender, salt, sealed copy and key record. The chain remains the source of truth for *whether* it was witnessed.

## Verifying

`checkEvidence(raw, salt, key?)` (web) and `pnpm arq check` (CLI) re-verify:

- DKIM, against the key carried in the proof link or bundle, or today's DNS key if none is carried;
- the commitment, which must exist on chain;
- the witness's recorded `dkimKeyHash` and `selectorHash`, which must match the email's.

The verifier applies **their own cutoff** to the witness time. The verdicts are `authentic`, `after-cutoff`, `not-witnessed`, `mismatch`, `invalid` and `unknown`.

Proof links are `/verify#c=<commitment>&s=<salt>&k=<base64url key record>`. Fragments never reach a server.

## Keys and storage

| Data | Where | Why |
| --- | --- | --- |
| Account keys (secp256k1 + ML-DSA-87) | QoreX only | Arq never sees them; it asks QoreX to sign |
| Vault seed (recovery code `ARQ1-…`) | `localStorage` per account; the user's backup | QoreX can't register KEM keys from a site or decrypt, so Arq holds its own ML-KEM-1024 key |
| Vault public key | ArqRegistry event, hash in storage, bound by an ML-DSA-87 signature | Lets others seal copies to you |
| Records, sealed copies, salts | IndexedDB on the device | Private details never leave the device |
| Witness records | ArqRegistry | Public, minimal, permanent |

## Recipients

`resolveRecipient(address)`:
1. Look for an Arq vault key: `vaultKeyHash(account)`, plus the `VaultKeyPublished` event, hash-checked.
2. Fall back to QoreChain's KEM registry (`MsgRegisterKEMKey`, read over REST).

## Failure handling

`describeError` maps the following to plain language, saying whether anything was recorded and what to do:
- wallet cancellations;
- decoded contract errors: `PqcKeyNotUsable`, `AlreadyWitnessed`, `BadSignature`, `PrecompileInactive`;
- EVM-window refusals (codes 26/27);
- wrong network;
- RPC failures.

Simulation runs before QoreX is asked to sign a transaction, so reverts surface early.

## Development harness

`apps/web/src/dev/devWallet.ts` is a stand-in for the QoreX extension. It uses the same QoreSign signing and the same ML-DSA key derivation, and is used to exercise the real flow against diana from `pnpm dev`. It loads only under `vite dev` with `VITE_DEV_WALLET_MNEMONIC` in `.env.development.local`, a file production builds never read.
