# AI usage

Arq was built by a small team working with Claude (Anthropic) as a coding agent in Claude Code. This file records how, as Build Before Q-Day asks for the Best AI-Native Build award.

## Workflow

1. **Research and selection.** The agent read the fest rules, QoreChain's docs and all ~320 submitted projects, then mapped what was crowded and which primitives were unused. Arq came out of that: nobody else touched DKIM or the "Q-Day breaks past signatures" problem.
2. **Product model first.** `docs/PRODUCT.md` (flows, data and key decisions) was written before any app code, and the routes and contracts follow it.
3. **Feature branches and PRs.** Each increment (contract, core, design system, onboarding, witness flow, records, verifier, CI) was built on a branch, tested, reviewed in a PR and merged. The PR descriptions record what changed and how it was verified.
4. **Verification against independent implementations.**
   - The DKIM verifier is tested against mailauth's signer.
   - Statement bytes are pinned by golden vectors in both Solidity and TypeScript, and checked against QoreSign.
   - The UI was reviewed in a real browser at desktop and phone widths, in light and dark mode.
   - Commitments, vault salts and recovery codes are recomputed with Node's own crypto (OpenSSL) rather than the noble libraries the app ships.
   - The public demo's salt, commitment and signed statement are recomputed in CI and compared with the witness recorded on diana.
5. **A second contributor's review pass.** On 2 December a second team member (GitHub: Nailer) ran a review-and-hardening pass with Claude Code (Claude Opus 5.5) on the branch `feat/checker-hardening`. The agent read the repository, the fest's rules and the jury rubric, proposed changes that fit the product without touching the deployed contract, then wrote each one as a separate commit with its tests and checked it against the live diana deployment: a test suite for the web app (it had none), the fixes listed below, a downloadable report for the public checker, and [VERIFY_ON_CHAIN.md](VERIFY_ON_CHAIN.md), whose `cast` outputs were all recorded live.

## What the AI produced vs. what people decided

| Area | AI-generated | Human |
| --- | --- | --- |
| Concept | Ecosystem analysis, options, recommendation | Chose Arq and the Encrypted Apps category |
| Contracts, core, web, CI | All code, tests, design system, copy and docs in this repository | Owns the repository; funds the testnet deployer; reviews the PRs |
| Verification | Automated tests, browser review passes | Testing with real inboxes and the real QoreX wallet |
| Review pass (2 Dec) | Gap analysis against the rubric; the code, tests and docs on `feat/checker-hardening`; live checks on diana | Nailer asked for the pass and set its bar (reasonable changes that fit the product); the team reviews the PR before merging |

The team should add its own review notes and changes here as they make them.

## Problems the review caught (and fixed)

- The landing demo claimed "Authentic" before any witness existed. The verdict now follows chain state.
- The checker claimed "QoreChain confirmed the key" while the chain lookup had failed. It now shows that line only on a real key match.
- `.eml` downloads went through a string round-trip that would corrupt 8-bit bytes. They are now binary.
- A Vite env file could have leaked a dev mnemonic into production builds. Dev secrets now live in `.env.development.local`, which production builds never read, and the bundle was checked.
- Network-error matching looked for "rate", "fetch" and "429" anywhere, so "could not generate the ML-DSA-87 signature" told people QoreChain was down. It now matches whole words.
- DKIM key lookups asked only Cloudflare although two resolvers were listed, and a SERVFAIL read as "the sender rotated their key". Lookups now fall back to Google and keep NXDOMAIN final.
- HTML-only email previews decoded `&amp;lt;` twice and left `&rsquo;`, `&#39;` and similar raw. Entities are now decoded once, and block elements end lines.
- A proof link opened while the checker was already showing (fragment change, no reload) was ignored, so the page kept checking against the previous link. The checker now follows the URL.
