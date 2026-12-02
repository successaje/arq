# Audit notes

## Where the post-quantum precompiles are used

| Call | Where | What it protects | Tests |
| --- | --- | --- | --- |
| `pqcKeyStatus` (0x…0a02) | `ArqRegistry._usablePqcKey` | Only accounts with a registered, **possession-proven** ML-DSA-87 key can witness or publish a vault key | `test_Witness_RevertsWithoutRegisteredKey`, `…WithoutPossessionProof`, `…OnWrongAlgorithm` |
| `pqcVerify` (0x…0a01) | `ArqRegistry._verify` via `_authorize` | A record or vault key exists only with the account's ML-DSA-87 signature over the canonical statement | `test_Witness_ClassicalKeyAloneCannotWitness`, `…SignatureIsBoundToNonce`, `…BoundToDeployment`, `…BoundToChain`, `testFuzz_SignatureForOneCommitmentCannotWitnessAnother`, `test_PublishVaultKey_RevertsOnSignatureForAnotherKey` |
| Empty-return guard | both | An inactive precompile (mainnet today) reverts instead of passing | `test_Witness_RevertsWhenPrecompileInactive` |

## Invariants

These are declared at the top of `contracts/src/ArqRegistry.sol`:

| Invariant | Covered by |
| --- | --- |
| I1: first witness wins | `test_Witness_FirstWitnessWins` |
| I2: ML-DSA authorisation | the tests above |
| I3: the nonce increases by exactly one per accepted statement, shared across statement kinds | `testFuzz_NonceIncreasesByOnePerWitness`, `test_NonceIsSharedAcrossStatementKinds` |
| I4: statements bound to chain id and deployment | `…BoundToChain`, `…BoundToDeployment` |
| I5: a key sighting's first-seen time is immutable | `test_Witness_KeySightingKeepsFirstSeen` |

## Cross-implementation checks

- **Statements:** golden vectors pin the Solidity and TypeScript statement bytes (`test_*StatementGoldenVector` and `packages/core/test/statement.test.ts`). They also equal QoreSign's `messagePqSignBytes`, which is what QoreX signs.
- **DKIM:** the in-browser verifier is tested against an independent signer (mailauth) across every canonicalisation mode, Ed25519 and tampering cases.

## QCAI audit

Use the "Ethereum (EVM/Solidity)" setting for both stages. QoreChain's QCAI EVM setting doesn't score the PQC precompiles yet, so this table documents their use.

Reports go in `docs/audit/` with the date in each filename.
