# RxShield: project context and handoff (written Thu 3 Dec 2026)

## Mission
CyStar Winter School on Decentralised Trust hackathon (IIT Madras, with C-DAC).
**Hard submission deadline: Saturday 5 Dec 2026, 1:00 PM IST.** The schedule lists
9:30 AM to 1:00 PM as the build window. The user still has to ask an organiser
whether code written earlier is allowed.

RxShield is a privacy-first e-prescription app with a drug clash check and
single-use dispensing, using Sethu as the trust layer. The team has finalised it.
As of this handoff the user has done no setup: no GitHub repo, no Sethu
registration, nothing run on their machine.

## Sources of truth, highest first
1. `docs/openapi.yaml` (not yet downloaded: get it from the Sethu API at `/openapi.yaml`)
2. `docs/sethu-team-guide.md`
3. This file
4. `docs/rxshield-blueprint.pdf` (the product design; its API details are outdated)

## Event rules
- Build, do not break: no penetration tests, fuzzing or load tests on the sandbox.
- Test data only. No real personal data in claims, schemas, DID services or the repo.
- No PII on chain. Raw credentials and user data stay in our database.
- About 60 requests a minute per team, plus lifetime quotas on DIDs, schemas and
  credentials. A key that creates DIDs without issuing can be paused.
- The MVP must visibly show selective disclosure and revocation.
- The team has to sign the responsible-use declaration.

## Where the blueprint is wrong (follow the team guide)
- Auth is a static API key approved by an organiser, not a 60-minute JWT.
- Routes are under `/v1/`. There is no `/presentation-requests`; we create nonces.
- Schema approval and issuer approval are two separate steps.
- Schemas are JSON Schema 2020-12 plus a top-level `disclosable` list.
- `/v1/verify` reports nine checks, not six.
- A presentation is bound to nonce and audience. A copied QR fails `holder_binding`
  elsewhere. For the Pharmacy B demo the patient creates a new presentation.
- Our server does the dispense locking. Sethu records the revocation.

## What exists
| Path | Contents |
|---|---|
| `src/lib/sethu/` | Only code that calls Sethu: live client, offline mock, rate limiter |
| `src/lib/safety/engine.ts` | Deterministic drug clash and allergy rules |
| `src/lib/privacy.ts` | Over-ask guard |
| `src/lib/db.ts` | SQLite schema (node:sqlite): users, prescriptions, wallet, nonces, sessions, consent, abuse log, dispense lock |
| `src/lib/pharmacy.ts` | Nonce, verify, dispense lock (DB primary key), doctor cancel, abuse log |
| `schema/prescription.schema.json` | Credential schema |
| `src/app/` | Next.js 16 app: 4 screens + API routes, per-role login cookies |
| `src/lib/server/` | `getApp()` singleton (DB per mode in `data/`, Sethu, vault, demo users), auth helpers |
| `src/lib/vault.ts` | AES-256-GCM PDF encryption, local blob store (`data/blobs`), hand-built PDF |
| `scripts/` | `sethu-setup`, `sethu-smoke`, offline `demo` |
| `test/rxshield.test.ts` | Tests |

Commands: `npm run dev`, `npm run build`, `npm install`, `npm test`, `npm run typecheck`, `npm run demo`,
`npm run sethu:setup`, `npm run sethu:smoke`.

State at handoff: tests and type check passed in a Linux cloud workspace with
Node 22, against the mock. **Nothing has run against the real sandbox.**

## Unconfirmed (resolve with openapi.yaml and the smoke test)
- Field names in the verify, status, DID list and credential issue replies
  (`normalize.ts` and `live.ts` guess some).
- Whether a revoked credential can still be presented.
- Whether a failed verification still returns claims (the abuse log needs drug name
  and schedule; otherwise look them up in our database).

## Known gaps to fix
- DONE: random session id separate from the nonce, bound to the pharmacy id. Still to do:
  DONE: pharmacy login (scrypt password, per-role httpOnly cookie).
- DONE: all state in SQLite (`data/rxshield-<mode>.db`); mock Sethu state persisted in the kv table.
- IPFS: user chose none for now. Encrypted PDFs go to `data/blobs`, id `local-sha256-<hex>`.
- Live mode reads issuer/holder DIDs from `.sethu-state.json` (from `sethu:setup`).
- Next.js type check is off in `next build` (TypeScript 7); `npm run typecheck` covers it.
- DONE: abuse log reason comes from prescriptions.status (dispensed vs cancelled).
- The mock does no cryptography.

## Build order
1. Git and GitHub: first commit, push to the user's empty private repo.
2. Sethu onboarding (the user does the sign-up and approvals): team, API key, then
   `sethu:setup`, organiser approvals, `sethu:smoke`, fix the reply parsing.
   Start this first in parallel, since approvals take time. Keep building on the mock.
3. Next.js + Tailwind app in this repo, SQLite storage (`node:sqlite` avoids a native
   build): users, wallet, nonces, consent receipts, abuse log, prescription ref to
   credential id, and a unique constraint for the dispense lock.
4. Doctor screen (issue, emergency cancel) and Patient wallet (disclosure toggles,
   over-ask warning, QR or link).
5. Pharmacy screen (nonce QR, nine-check card, cart clash warning, dispense) and
   Regulator screen (abuse feed, three-tier storage inspector).
6. AES-256-GCM encrypted prescription PDF on IPFS before issuing; its CID goes in
   `encryptedPdfCid`. Provider not chosen: ask the user. Keep a local fallback.
7. README, slides and a 3-minute demo script.

An end-to-end working flow matters more than extra features.

## Working rules
- The user is a student building under time pressure. Give short, exact steps and
  explain any command they must run themselves.
- Never print, log or commit `.env` or the API key. The user types the key into `.env`.
- The key is used server side only.
- Show the file list and ask before the first push. Ask before running
  `sethu:setup` or `sethu:smoke`, which use real quota.
- No LLM in any verification, signing or safety decision.
- Drug rules are demo data, not clinical advice. Do not claim more than the code does.
- Commit after each working step; run tests and type check first.
