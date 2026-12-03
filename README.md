# RxShield

Privacy-first e-prescription, drug-safety check and single-use dispensing, built on Sethu.
CyStar Winter School on Decentralised Trust hackathon. **Test data only.**

## Run it (offline)
    npm install
    npm test
    npm run demo

Needs Node 20.6 or newer (22 LTS recommended).

## Connect the real Sethu sandbox
1. `cp .env.example .env`, add your API key, set `MOCK_MODE=false`, put your team name in `SETHU_SCHEMA_ID`.
2. `npm run sethu:setup` and send the printed schema id and issuer DID to an organiser. Re-run to check status.
3. Once approved: `npm run sethu:smoke` (issue, present, verify, revoke, verify).

Never commit `.env`. The key stays on the server, never in browser code.

## Layout
| Path | Contents |
|---|---|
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
- [x] SQLite storage (node:sqlite): nonces, sessions, dispense lock, abuse log, prescriptions
- [ ] SQLite: users and logins, wallet, consent receipts wired into screens
- [ ] AES-256-GCM encrypted prescription PDF on IPFS
- [ ] Doctor (issue, cancel), Patient wallet, Pharmacy, Regulator screens
- [ ] Slides and demo script

## What to say honestly
- The mock does no cryptography.
- Sethu records revocation. The lock against two simultaneous dispenses is in our server.
- Our backend revokes on the issuer's behalf; the platform holds the signing keys.
- Drug rules are a small demo set, not clinical advice.
- A revoked credential does not say whether it was dispensed or cancelled; our database must.
