# Check Arq on chain

Everything Arq claims about QoreChain can be checked from a terminal in a few minutes with Foundry's `cast` and the public diana RPC. No account, key or test QOR is needed: every command is a read or an `eth_call` simulation, and nothing is sent.

The outputs below were recorded on diana on 2 December 2026.

```sh
export RPC=https://evm-testnet.qore.host
export REG=0xe16cccd3e94e7932af8d016e30548eb2ed9d3b7f   # ArqRegistry (deployments/diana.json)
export W=0x0cb66f9bb7f5acf3aab10dd2544b60203bf739f6     # the account that witnessed the demo email
export C=0x2aa2f88553602d92954b85e47c97f426aca42a174bc52536cb283bef365059b3   # the demo email's commitment
export K=0x788949187e8a2576a502556ba3f481be409f881404c7f674f133186097ef8610   # sha256 of the demo sender's DKIM key
export S=0x57fefaa04d59c3395d177bf8d6aa36ec7faad6c4c809c5741316392a2ba7de16   # hash of the demo sender's selector name
export TX=0x8977577c44c6f10ca7d13fcff98a4bcb6fb5939b99440da42e78e67418e20b35  # the witness transaction
```

## 1. The registry runs on diana and is bound to its chain id

```sh
cast chain-id --rpc-url $RPC
# 9800
cast call $REG "chainId()(string)" --rpc-url $RPC
# "qorechain-diana"
```

Every statement the registry accepts starts with `qorechain-msg-v1|qorechain-diana|` and names the registry's address, so a signature can't be replayed on another chain or deployment (invariant I4).

## 2. The demo email has a witness

```sh
cast call $REG "witnesses(bytes32)(address,uint64,uint64,bytes32,bytes32)" $C --rpc-url $RPC
# 0x0cB66f9BB7f5acF3Aab10dD2544b60203Bf739F6   witness
# 11123832                                     block
# 1796181442                                   time (2026-12-02 03:17:22 UTC)
# 0x788949187e8a2576a502556ba3f481be409f881404c7f674f133186097ef8610   DKIM key hash
# 0x57fefaa04d59c3395d177bf8d6aa36ec7faad6c4c809c5741316392a2ba7de16   selector hash
```

`apps/web/test/demo.test.ts` recomputes this commitment, its salt and the signed statement from the demo email and the public demo vault, so CI fails if the demo and the chain ever disagree.

## 3. A verifier's cutoff is exact to the second

```sh
cast call $REG "isWitnessedBefore(bytes32,uint64)(bool)" $C 1796181442 --rpc-url $RPC
# true
cast call $REG "isWitnessedBefore(bytes32,uint64)(bool)" $C 1796181441 --rpc-url $RPC
# false
```

## 4. The witness holds a registered, possession-proven ML-DSA-87 key

The registry asks QoreChain's `pqcKeyStatus` precompile (0x…0a02) before it accepts anything. Ask it yourself:

```sh
cast call 0x0000000000000000000000000000000000000a02 "pqcKeyStatus(address)(bool,uint8,bytes,bool)" $W --rpc-url $RPC
# true          registered
# 1             algorithm: ML-DSA-87
# 0x…           the public key, 2,592 bytes
# true          possession proven
```

## 5. The witness was authorised by an ML-DSA-87 signature over the exact statement

The bytes the account's key signed, as the registry rebuilds them:

```sh
cast call $REG "witnessSignedBytes(address,bytes32,bytes32,bytes32,uint256)(bytes)" $W $C $K $S 0 --rpc-url $RPC | cast to-ascii
# qorechain-msg-v1|qorechain-diana|arq-v1|registry=0xe16cccd3e94e7932af8d016e30548eb2ed9d3b7f|witness=0x0cb66f9bb7f5acf3aab10dd2544b60203bf739f6|commitment=0x2aa2…59b3|dkimKey=0x7889…8610|selector=0x57fe…de16|nonce=0
```

The signature that `pqcVerify` (0x…0a01) checked is the last argument of the transaction:

```sh
cast decode-calldata "witness(bytes32,bytes32,bytes32,bytes)" $(cast tx $TX input --rpc-url $RPC) | tail -1 | awk '{print (length($0)-2)/2 " bytes"}'
# 4627 bytes   (an ML-DSA-87 signature)
cast receipt $TX status --rpc-url $RPC
# 1 (success)
cast receipt $TX gasUsed --rpc-url $RPC
# 460772
```

## 6. The account's ML-KEM-1024 vault key is bound to it by ML-DSA-87

Sealed copies go to recipients' ML-KEM-1024 keys. An Arq vault key counts only once its account has bound it with an ML-DSA-87 signature (`publishVaultKey`). The registry stores the key's hash and emits the full key:

```sh
cast call $REG "vaultKeyHash(address)(bytes32)" $W --rpc-url $RPC
# 0x89608e0da4c2027eccfabb4fb4ebd6bf2f3959e4be5a3251461615f6080c0220

DATA=$(cast logs --address $REG "VaultKeyPublished(address indexed,bytes32 indexed,bytes,uint256)" \
  --from-block 11123909 --to-block 11123909 --rpc-url $RPC --json | jq -r '.[0].data')
KEY=$(cast decode-abi --input "f(bytes,uint256)" $DATA | head -1)
echo $(( (${#KEY} - 2) / 2 )) bytes
# 1568 bytes   (an ML-KEM-1024 public key)
printf '%s' "${KEY#0x}" | xxd -r -p | shasum -a 256
# 89608e0da4c2027eccfabb4fb4ebd6bf2f3959e4be5a3251461615f6080c0220   (matches vaultKeyHash)

cast call $REG "vaultKeySignedBytes(address,bytes32,uint256)(bytes)" $W 0x89608e0da4c2027eccfabb4fb4ebd6bf2f3959e4be5a3251461615f6080c0220 1 --rpc-url $RPC | cast to-ascii
# qorechain-msg-v1|qorechain-diana|arq-vault-v1|registry=0xe16c…3b7f|account=0x0cb6…39f6|kem=0x8960…0220|nonce=1
```

That binding was transaction `0x0f0bed8c9ede920649fa21352b551c7e2c163eeb1c4c9191bcab7b691e6ede03` (block 11123909), with a 4,627-byte ML-DSA-87 signature. The account's nonce is now 2: one witness, one key binding.

```sh
cast call $REG "nonces(address)(uint256)" $W --rpc-url $RPC
# 2
```

## 7. The chain refuses what it should

Simulated with `eth_call`, so nothing is recorded. The fresh commitment is random, so nobody has witnessed it.

| Attempt | Command | Reverts with |
| --- | --- | --- |
| A random 4,627-byte "signature" from a ready account | `cast call $REG "witness(bytes32,bytes32,bytes32,bytes)" 0x$(openssl rand -hex 32) $K $S 0x$(openssl rand -hex 4627) --from $W --rpc-url $RPC` | `0x5cd5d233` `BadSignature()`: `pqcVerify` rejected it |
| Any account without a registered post-quantum key | `cast call $REG "witness(bytes32,bytes32,bytes32,bytes)" 0x$(openssl rand -hex 32) $K $S 0x1234 --from 0x000000000000000000000000000000000000dEaD --rpc-url $RPC` | `0x4496d274…dead` `PqcKeyNotUsable(address)` |
| The demo email again | `cast call $REG "witness(bytes32,bytes32,bytes32,bytes)" $C $K $S 0x1234 --from $W --rpc-url $RPC` | `0x606b5869…59b3` `AlreadyWitnessed(bytes32)`: the first witness never changes (I1) |

Decode any of them with `cast decode-error <data> --sig "PqcKeyNotUsable(address)"`.

## 8. The same check without a terminal

Open the [public checker](https://successaje.github.io/arq/verify) and press **Check the original** or **Check the forgery**. Both emails carry a valid DKIM signature from the same key; only the original has a witness. **Download the report** saves the facts above for that email as a text file, including the witnessing transaction and a `cast call` to repeat the lookup.

## What this shows, and what it doesn't

- It shows that the demo email's DKIM signature was recorded at block 11123832 by an account whose ML-DSA-87 key QoreChain checked on chain, and that classical keys, bogus signatures and repeats are refused.
- It doesn't show that an email's content is true, or that the sender meant it: see [THREAT_MODEL.md](THREAT_MODEL.md).
- These are diana testnet facts. The PQC precompiles aren't active on mainnet yet, and ArqRegistry refuses to run without them (`PrecompileInactive`, `0x16414c58`).
