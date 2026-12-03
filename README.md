# RxShield

Privacy-first e-prescription, drug-safety check and single-use dispensing, built on Sethu.
CyStar Winter School on Decentralised Trust hackathon. **Test data only.**

## Run the app (offline, mock mode)
    npm install
    npm run dev          # then open http://localhost:3000

Every account's password is `rxshield-demo` (change it with `DEMO_PASSWORD` in `.env`).
Data is stored in `data/` (SQLite + encrypted PDFs). Delete that folder to reset the demo.

Checks: `npm test`, `npm run typecheck`, `npm run demo` (the story in the terminal).

## Demo walk-through (3 minutes)
1. **Doctor**: log in as Dr Meera, press *Sign and issue* (the form is prefilled with the test story).
2. **Pharmacy**: log in as Pharmacy A, keep all four fields ticked (it over-asks), press *New one-time QR*, copy the link.
3. **Patient**: log in as Arjun, paste the link, see the over-ask warning, hide diagnosis and phone, share.
4. **Pharmacy A**: nine checks pass; diagnosis and phone show as hidden. Add Aspirin: CRITICAL alert. Remove it, dispense: the credential is revoked.
5. **Pharmacy B**: *Switch account* to Pharmacy B, make a new QR, the patient shares again: rejected on `revocation_status`.
6. **Regulator**: the blocked attempt appears with drug and schedule only, and the 3-tier storage view.

Needs Node 20.6 or newer (22 LTS recommended).

## Connect the real Sethu sandbox
1. `cp .env.example .env`, add your API key, set `MOCK_MODE=false`, put your team name in `SETHU_SCHEMA_ID`.
2. `npm run sethu:setup` and send the printed schema id and issuer DID to an organiser. Re-run to check status.
3. Once approved: `npm run sethu:smoke` (issue, present, verify, revoke, verify).

Never commit `.env`. The key stays on the server, never in browser code.

## Layout
| Path | Contents |
|---|---|
| `src/app/` | Next.js screens and API routes (`/api/doctor`, `/api/patient`, `/api/pharmacy`, `/api/regulator`, `/api/auth`) |
| `src/lib/server/` | App instance (DB, Sethu, vault, demo users) and logins |
| `src/lib/db.ts`, `src/lib/vault.ts` | SQLite schema; AES-256-GCM encrypted PDF store |
| `src/lib/sethu/` | The only code that talks to Sethu (live and mock), rate limited |
| `src/lib/safety/` | Deterministic drug clash and allergy rules |
| `src/lib/privacy.ts` | Over-ask (data minimisation) guard |
| `src/lib/pharmacy.ts` | Single-use nonce, verify, dispense lock, abuse log |
| `schema/` | Prescription schema sent to Sethu |
| `scripts/`, `test/` | Setup, smoke test, demo, tests |

## Status
- [x] Sethu adapter, mock mode, schema, setup scripts
- [x] Selective disclosure, nonce replay block, dispense lock, revocation (against mock)
- [x] Clash rules, over-ask guard, abuse log without patient identifiers
- [ ] Team, API key, schema and issuer approved
- [ ] Live run confirmed (response parsing is partly assumed until then)
- [x] SQLite storage (node:sqlite): users and logins, wallet, nonces, sessions, consent receipts, dispense lock, abuse log
- [x] AES-256-GCM encrypted prescription PDF, stored locally (IPFS provider not chosen; the id is a content hash)
- [x] Doctor (issue, cancel), Patient wallet, Pharmacy, Regulator screens (Next.js + Tailwind)
- [ ] Slides and demo script

## What to say honestly
- The mock does no cryptography.
- Sethu records revocation. The lock against two simultaneous dispenses is in our server.
- Our backend revokes on the issuer's behalf; the platform holds the signing keys.
- Drug rules are a small demo set, not clinical advice.
- A revoked credential does not say whether it was dispensed or cancelled; our database must.
