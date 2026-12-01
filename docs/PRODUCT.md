# Arq product model

## Thesis

Email is the most common written evidence there is, and almost every email carries a DKIM signature from the sender's domain, usually RSA-2048. Once a quantum computer can recover RSA keys, anyone can produce a "validly signed" email from any domain, dated any year. That breaks the evidence value of every email already sent, not just future ones.

**Arq witnesses an email's signature with a post-quantum key today, so the email still counts as evidence after DKIM stops meaning anything.**

## Who it is for

- **Primary: a person holding an email that may matter later.** An offer letter, a landlord's promise, a settlement, a contractor's agreement, or a record of harassment.
- **Secondary: whoever has to trust it later.** A lawyer, a journalist, an HR investigator, a court. They use the public verify page and never need an account.

## Core action

**Witness an email.** Drop a `.eml` file, approve twice in QoreX, done in under a minute.

## Product loop

1. **Personal:** every important email gets arq'd, and the vault becomes the place your evidence lives.
2. **Social:** you send a proof link or a sealed copy to the other side, a lawyer or a journalist. They open the verify page, see the check pass, and start witnessing their own mail.

## The magic moment

On the verify page, two emails from the same domain both show a **valid DKIM signature**. One was forged with the domain's leaked key. Arq accepts the original, because it was witnessed before the cutoff, and rejects the forgery, because nobody could have witnessed it back then.

## Why QoreChain

| Need | QoreChain primitive | Where in Arq |
| --- | --- | --- |
| A witness no quantum computer can forge | ML-DSA-87 signature checked on chain by `pqcVerify` (0x…0a01) | `ArqRegistry.witness` |
| Only real post-quantum accounts can witness | `pqcKeyStatus` (0x…0a02), registered and possession-proven | `ArqRegistry._usablePqcKey` |
| A private copy nobody can harvest and decrypt later | ML-KEM-1024 via QoreSeal | sealed bundles |
| Recipient keys you can trust | the chain's KEM registry, plus Arq vault keys bound to accounts by an ML-DSA-87 signature verified on chain | `ArqRegistry.publishVaultKey`, recipient resolution |
| A stolen classical key can't act for you | hybrid-signed accounts and scoped EVM windows | QoreX transactions |
| No backend | CORS-open public RPC/REST (since 28 Nov 2026) | every read in the app |

## Essential flows

| Flow | Behaviour |
| --- | --- |
| First visit `/` | What Arq is, a live proof (a real witnessed demo email checked against the chain), how it works, CTA "Witness an email". |
| Connect `/app` | Detect QoreX. Not installed: install link, plus a deep link to open Arq inside the QoreX phone app. Connected: account readiness (post-quantum key registered with proof of possession, network). |
| Vault setup (once per device) | Generate the vault key, show the recovery code, confirm it's saved, publish the vault's encryption key bound by an ML-DSA-87 signature (optional, enables receiving sealed copies). Restore from a recovery code on a new device. |
| Witness `/app/witness` | Drop `.eml` → review (sender, subject, date, DKIM verified in the browser) → optional extra recipients → staged progress: Sealing → Sign in QoreX → Checking signature → Submit in QoreX → Confirming → Witnessed. |
| Result | Witnessed time, proof link, download sealed copy, details on demand (commitment, transaction, block). |
| History `/app` | The vault list: on-chain records for this account joined with local details. Empty state leads to the first witness. |
| Record `/app/r/:commitment` | Status, proof link, open the sealed copy (decrypted in the browser), send a sealed copy to someone. |
| Open `/app/open` | Drop a `.qoreseal` you received → decrypt with your vault → view → check its witness. |
| Verify `/verify` | Public. Proof link or email + salt → verdict against your own cutoff date. Includes "See a forgery get caught". |
| Errors | Cancelled signature, account not ready, wrong network, RPC down, transaction reverted (decoded), already witnessed (opens the existing record), no EVM window, recipient has no key. Each one says what happened and what to do; funds and data stay safe. |
| Returning | Vault remembered on the device, records from the chain, a connection prompt only when an action needs it. |

## Data

- **On chain:**
  - witness records: commitment → witness, time, DKIM key hash, selector hash
  - DKIM key sightings
  - vault key bindings (key hash in storage, full key in the event)
  - per-account nonce
- **On the device:**
  - the vault seed (recovery code)
  - records' display details (subject, sender)
  - sealed copies
- **Nowhere:** plaintext email on any server. Arq has no server.

## Key decisions

- **Commit to the DKIM signature (`b=`), not the file.** It is stable across re-exports, and a forgery needs a new one.
- **The salt is derived from the vault:** `salt = HMAC(vault, sha256(b=))`. With your vault and the email you can always re-derive your proof, and the sender can't test whether you witnessed their mail.
- **A vault key with a recovery code**, the same pattern as QoreChain's own QRC1 PQC recovery codes. Reason: QoreX can't yet register KEM keys from websites and doesn't expose decryption, so Arq holds its own ML-KEM key, protected by a recovery code the user saves.
- **Statements are domain-separated:** QoreSign `qorechain-msg-v1|<chainId>|` plus `arq-v1|registry=<address>|…`, so a signature can't be replayed on another chain, another deployment or as a transaction.
