# Roadmap

Ordered by value to users, not by ease.

1. **Forward to Arq.** An inbound address (for example a Cloudflare Email Worker) receives a message forwarded *as an attachment*, verifies it with `@arq/core`, and replies with a QoreX deep link (`https://link.qore.network/browse?url=…`) that opens the witness flow pre-filled. The user still signs with their own keys; the service never signs, and deletes its copy once the user has sealed theirs.
2. **Historical DKIM keys.** Fall back to the zkEmail DKIM archive (`archive.prove.email`) when a key has been rotated out of DNS, and record Arq's own PQ-attested sightings, which the registry already stores.
3. **Second timestamp anchor.** Stamp each commitment with OpenTimestamps (Bitcoin) and carry the `.ots` proof in the record. This addresses QoreChain's classical consensus signatures.
4. **Passphrase-wrapped vault** (Argon2id + AES-GCM), so the seed isn't stored in the clear on the device.
5. **QoreX-native KEM keys.** When QoreX can register ML-KEM keys and decrypt, offer them as vault recipients alongside the Arq vault key.
6. **Mainnet.** Once QoreChain governance activates `pqcVerify` and `pqcKeyStatus` on `qorechain-vladi`, deploy there.
7. **Mail-client add-ons** (Gmail, Outlook): "Arq this email" without exporting `.eml` files.
