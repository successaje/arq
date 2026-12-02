# Threat model

## What a witness claims

> Account W, holding a possession-proven ML-DSA-87 key, attested at time T that it held an email whose DKIM signature commits to C, signed under DKIM key K for selector S.

Together with the email and its salt, a verifier concludes that **this DKIM signature existed at time T**. If T is before the verifier's cutoff (when they stopped trusting the sender's key), the email was not forged with a broken key.

A witness does **not** claim that the email's content is true, that the sender meant it, or that the email was sent to W.

## Assets

- The evidential value of a witnessed email.
- The privacy of the email itself, and of the fact that someone witnessed it.
- The vault seed (recovery code).
- The user's QoreChain account.

## Adversaries and outcomes

| Adversary | Capability | Outcome |
| --- | --- | --- |
| Post-Q-Day forger | Recovers a domain's RSA key and signs new emails with any date | The forged signature has no witness from before the cutoff. **Rejected** (`not-witnessed`). |
| Forger with a substituted key | Presents a proof link carrying an attacker-made DKIM key | The witness stored `sha256(p=)`; a different key fails `keyMatches`. **Rejected** (`mismatch`). |
| Classical-key thief | Holds W's secp256k1 key (leaked, or recovered via Shor) | Can send EVM transactions as W but can't produce W's ML-DSA-87 signature, so `witness()` reverts (tested). Can't read sealed copies (ML-KEM-1024). |
| Replay | Reuses a valid statement signature | The statement binds chain id, registry address, W and W's nonce (tested across nonce, deployment and chain). |
| Curious sender | Has the same email and wants to know if the recipient arq'd it | The commitment is salted with a vault-derived secret, so they can't test it. |
| Harvest-now-decrypt-later | Stores sealed copies, or watches proof links | Copies are ML-KEM-1024 sealed. Proof links reveal only a commitment, a salt and a public key, not the email. |
| Malicious site asking QoreX to sign an Arq statement | Gets a signature for a statement the user didn't intend | QoreX shows the full statement text before signing. The statement only authorises a witness of a specific commitment, which grants nothing else. |
| Pre-Q-Day forger | Fakes an email before RSA falls | Can't; that needs the domain's private key. Arq does **not** defend against a domain whose key was stolen classically. That is a sender compromise. |

## Residual risks, stated plainly

1. **Classical consensus.** QoreChain's validator signatures are classical, and the testnet has a small, team-run validator set. Someone able to rewrite chain history could backdate a witness. Mitigations on the roadmap: a second anchor on Bitcoin via OpenTimestamps, and post-quantum witness co-signatures.
2. **Losing the vault seed** means losing the ability to open sealed copies and re-derive salts. The witnesses stay on chain. Users confirm they saved the code before using the vault.
3. **Vault seed in `localStorage`.** Any script running on Arq's origin could read it. Arq ships no third-party scripts or analytics, and all assets are self-hosted. A passphrase-wrapped vault is on the roadmap.
4. **DNS at witness time.** A DNS attacker could serve a fake DKIM key. Then the witness would record a key that doesn't match the domain's real history. Mitigation on the roadmap: cross-check two DNS-over-HTTPS resolvers and the zkEmail DKIM archive.
5. **The precompiles are testnet-only.** ArqRegistry reverts with `PrecompileInactive` instead of accepting.
6. **Proof links carry the salt.** Anyone with a link *and* the email can confirm the witness. That's the point of a link; share it deliberately.
