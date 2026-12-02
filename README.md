# Arq

![Arq: an original email witnessed and authentic, a forgery rejected](docs/brand/cover.png)

**Evidence that outlives RSA.** Arq witnesses an email's DKIM signature with a post-quantum key on QoreChain, so the email still counts as evidence after quantum computers can forge the signatures email relies on.

**Live app:** https://successaje.github.io/arq/ · **Public checker:** https://successaje.github.io/arq/verify · Built for Build Before Q-Day (QoreChain Developer Fest), Encrypted Apps track.

---

## The problem

Almost every email carries a DKIM signature from the sender's domain, usually RSA. It's how mail providers, investigators and newsrooms tell a real message from a fake one. A quantum computer that breaks RSA can sign *any* email as *any* domain, dated *any* year. That breaks the evidence value of every email already in your inbox, not just future mail: offer letters, landlords' promises, agreements, records of harassment.

The only thing that survives is a record made **before** a key falls, by a key that **doesn't** fall.

## What Arq does

1. **Drop the email** (`.eml`). Arq verifies its DKIM signature in your browser.
2. **Approve in QoreX.** Your account signs a short statement with its **ML-DSA-87** key, and QoreChain's `pqcVerify` precompile checks it on chain before anything is recorded.
3. **Keep the proof.** Only a salted fingerprint of the signature goes on chain. The email is sealed to your vault with **ML-KEM-1024**, so nobody can harvest it now and read it later.

Anyone can check the email later, with no account. They pick the date they stopped trusting RSA, and Arq tells them whether the email was witnessed before then. A forgery made with a recovered key carries a signature nobody witnessed, so it fails. They can download a plain-text report of the check to keep with the email.

## How QoreChain is used

| QoreChain capability | What Arq uses it for | Code |
| --- | --- | --- |
| `pqcVerify` precompile (0x…0a01), ML-DSA-87 | The registry accepts a witness only with the account's post-quantum signature over the canonical statement | [`ArqRegistry._verify`](contracts/src/ArqRegistry.sol) |
| `pqcKeyStatus` precompile (0x…0a02) | Only registered, possession-proven ML-DSA-87 keys count | [`ArqRegistry._usablePqcKey`](contracts/src/ArqRegistry.sol), [`usePqcReadiness`](apps/web/src/features/wallet/useReadiness.ts) |
| QoreX `signArbitrary` (QoreSign message signing) | Signs `qorechain-msg-v1\|<chainId>\|<statement>` with ML-DSA-87 | [`registryWrites`](apps/web/src/features/wallet/registryWrites.ts), [`statement.ts`](packages/core/src/statement.ts) |
| `verifyMessageWithChain` | Checks both signature layers against the on-chain key before any transaction | [`registryWrites`](apps/web/src/features/wallet/registryWrites.ts) |
| QoreSeal, ML-KEM-1024 | Sealed copies of every witnessed email, client-side | [`seal.ts`](packages/core/src/seal.ts), [`vault.ts`](packages/core/src/vault.ts) |
| KEM registry (`MsgRegisterKEMKey`) and ML-DSA key binding | Recipients for sealed copies: QoreChain's KEM registry, or an Arq vault key bound on chain by ML-DSA-87 (`publishVaultKey`) | [`recipients.ts`](apps/web/src/features/records/recipients.ts) |
| Scoped EVM windows | Witness transactions go through windows allowing only the registry | [`scripts/arq.ts`](scripts/arq.ts) (`window`), QoreX in the app |
| QoreX providers, deep links | Wallet connection; opening Arq inside the QoreX phone app | [`WalletProvider`](apps/web/src/features/wallet/WalletProvider.tsx) |
| CORS-open public RPC/REST | No backend: every read comes straight from the browser | [`lib/chain.ts`](apps/web/src/lib/chain.ts) |

## Deployments

| Network | Contract | Address |
| --- | --- | --- |
| QoreChain diana testnet (EVM 9800) | `ArqRegistry` | [`0xe16cccd3e94e7932af8d016e30548eb2ed9d3b7f`](https://explore.qore.network/address/0xe16cccd3e94e7932af8d016e30548eb2ed9d3b7f) |

- **Deployed** at block 11123813 in tx [`0x79e2c778…893324c`](https://explore.qore.network/tx/0x79e2c77825304432dc5fd2810eb7b9a10e2675fecbd50d1fa327a6cfb893324c). Full record: [`deployments/diana.json`](deployments/diana.json).
- **First witness (the public demo email)** at block 11123832 in tx [`0x8977577c…18e20b35`](https://explore.qore.network/tx/0x8977577c44c6f10ca7d13fcff98a4bcb6fb5939b99440da42e78e67418e20b35). QoreChain's `pqcVerify` checked a 4,627-byte ML-DSA-87 signature on chain; gas used was 460,772. Record: [`deployments/demo-witness.json`](deployments/demo-witness.json).

Checked live on diana:

| Case | Result |
| --- | --- |
| Original email + its proof link | `witnessed: true`, `keyMatches: true` |
| Forgery signed with the same DKIM key | `witnessed: false` |
| Witnessing the same email again | refused (`AlreadyWitnessed`) |
| Valid classical transaction, bogus ML-DSA signature | reverts `BadSignature()` (`0x5cd5d233`) |
| Account without a registered post-quantum key | reverts `PqcKeyNotUsable(address)` (`0x4496d274`) |

Try it without an email of your own: open the [public checker](https://successaje.github.io/arq/verify) and press **Check the original** or **Check the forgery**.

Check every row yourself with `cast` and the public RPC, no account needed: [docs/VERIFY_ON_CHAIN.md](docs/VERIFY_ON_CHAIN.md) walks through the witness record, the `pqcKeyStatus` answer for the witness account, the 4,627-byte ML-DSA-87 signature in the transaction, the ML-KEM-1024 vault key bound by ML-DSA-87, and the reverts.

The PQC precompiles are active on diana only. ArqRegistry refuses to run without them (`PrecompileInactive`).

## Repository

```
contracts/          ArqRegistry + ArqStatements (Solidity 0.8.28, Foundry), 22 tests
packages/core/      @arq/core: DKIM verification, commitments, statements, vault, sealing (49 tests)
apps/web/           The product (React + Vite): landing, public checker, vault, witness, records (38 tests)
scripts/            arq CLI, demo fixtures, deployment recorder
docs/               product model, architecture, threat model, audit notes, on-chain checks, roadmap, AI usage
```

Read next: [docs/PRODUCT.md](docs/PRODUCT.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) · [docs/VERIFY_ON_CHAIN.md](docs/VERIFY_ON_CHAIN.md)

## Run it locally

Requirements: Node 20+, pnpm 10, Foundry.

```sh
pnpm install
pnpm dev                       # http://localhost:5173
```

```sh
pnpm --filter @arq/core test   # 49 tests: DKIM vs mailauth, derivations vs Node's crypto, DNS fallback, vault, sealing, statements
pnpm --filter web test         # 38 tests: proof links, verdicts, reports, errors, the demo vs the diana witness
cd contracts && pnpm forge-std && forge test   # 22 tests
pnpm typecheck
```

### Environment

The web app runs with no `.env`: every value defaults to the diana testnet ([`apps/web/.env.example`](apps/web/.env.example)). To point it at a registry, set `VITE_ARQ_REGISTRY` and `VITE_ARQ_REGISTRY_BLOCK`.

To exercise the full flow from `pnpm dev` without the QoreX extension, put a **testnet-only** mnemonic in `apps/web/.env.development.local` as `VITE_DEV_WALLET_MNEMONIC`. This enables a development-only QoreX stand-in that production builds never include.

### Deploy the registry (diana)

```sh
cd contracts
cp .env.example .env           # QORE_MNEMONIC of a testnet-only account with test QOR
pnpm window register           # register the account's ML-DSA-87 key, with proof of possession
pnpm window open               # unscoped window (scoped windows refuse contract creation)
forge script script/DeployArq.s.sol --rpc-url qorechain_testnet --broadcast
cd .. && pnpm arq:record-deployment   # writes deployments/diana.json
pnpm arq window                # scoped window: only the registry
```

### CLI

```sh
pnpm arq status
pnpm arq witness message.eml --vault ARQ1-…    # same statement and pipeline as the app
pnpm arq check message.eml --salt 0x…
```

## Deploying the web app

Every push to `main` builds and deploys to GitHub Pages ([`.github/workflows/pages.yml`](.github/workflows/pages.yml)). The registry address comes from the repository variables `ARQ_REGISTRY` and `ARQ_REGISTRY_BLOCK`. CI runs typechecks, core and web tests, `forge fmt --check`, contract tests and the build on every PR.

## Licence

MIT. Scaffolded from `create-qorechain-dapp` 0.14.0 (`foundry` and `fullstack-web` templates). Uses `@qorechain/sdk`, `@qorechain/qoresign`, `@qorechain/qoreseal`, viem, noble, postal-mime, idb and lucide; `mailauth` in tests only.
