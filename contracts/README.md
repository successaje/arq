# Arq contracts

`ArqRegistry`: post-quantum witness records for DKIM-signed email, and ML-DSA-bound encryption keys for Arq vaults. See [`../docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md).

| Function | Who | Authorised by |
| --- | --- | --- |
| `witness(commitment, dkimKeyHash, selectorHash, sig)` | any account with a possession-proven ML-DSA-87 key | `pqcVerify` over `ArqStatements.witness(...)` |
| `publishVaultKey(mlkemPublicKey, sig)` | same | `pqcVerify` over `ArqStatements.vaultKey(...)` |
| `isWitnessedBefore(commitment, cutoff)` | anyone (view) | none |

Invariants are listed at the top of `src/ArqRegistry.sol` and covered in `test/ArqRegistry.t.sol`.

```sh
pnpm forge-std        # once
forge test -vv        # 22 tests; the PQC precompiles are mocked (see test/mocks/MockPQC.sol)
```

Deploy to diana (EVM chain id 9800):

```sh
cp .env.example .env              # QORE_MNEMONIC or PRIVATE_KEY + QORE_PQC_RECOVERY_CODE (testnet-only)
pnpm window register              # register the ML-DSA-87 key, once
pnpm window open                  # UNSCOPED window: scoped windows refuse contract creation
forge script script/DeployArq.s.sol --rpc-url qorechain_testnet --broadcast
```

Gotchas from the builder FAQ:
- Write precompile addresses in lowercase in Solidity.
- `eth_call` with a state-override object hides the PQC precompiles on diana; leave overrides out.
- With a scoped window, `allowed_targets` is checked against the transaction recipient only, so list the registry, not 0x…0a01.
- The explorer has no source verification yet. Keep the exact compiler settings (`foundry.toml`, solc 0.8.28) in the repo.

`scripts/window.ts` comes from `create-qorechain-dapp -t foundry` 0.14.0.
