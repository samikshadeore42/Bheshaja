*Register your team, get an API key, and build your own use case on the
Sethu DID / Verifiable Credential platform*

| **What**                            | **Address**                                   |
|-------------------------------------|-----------------------------------------------|
| Team console (sign up, sign in)     | https://console.13-126-76-180.sslip.io/signup |
| Platform API (your code calls this) | https://api.13-126-76-180.sslip.io            |
| Interactive API docs (Swagger)      | https://api.13-126-76-180.sslip.io/docs       |
| Public Sethu node (read-only)       | https://node.13-126-76-180.sslip.io           |

> **Test data only.** The sandbox is for the hackathon. Use made-up
> names and values; never put real personal data in claims, schemas or
> DID services.

[1. What Sethu gives you
[3](#what-sethu-gives-you)](#what-sethu-gives-you)

[2. Register your team [3](#register-your-team)](#register-your-team)

[3. Get your API key [3](#get-your-api-key)](#get-your-api-key)

[4. How to call the API [4](#how-to-call-the-api)](#how-to-call-the-api)

[5. Build your use case: the full flow
[4](#build-your-use-case-the-full-flow)](#build-your-use-case-the-full-flow)

[Step 1. Create an issuer DID and a holder DID
[4](#step-1.-create-an-issuer-did-and-a-holder-did)](#step-1.-create-an-issuer-did-and-a-holder-did)

[Step 2. Register a schema
[5](#step-2.-register-a-schema)](#step-2.-register-a-schema)

[Step 3. Wait for the organiser to approve the schema
[5](#step-3.-wait-for-the-organiser-to-approve-the-schema)](#step-3.-wait-for-the-organiser-to-approve-the-schema)

[Step 4. Ask to become an issuer, and wait for approval
[5](#step-4.-ask-to-become-an-issuer-and-wait-for-approval)](#step-4.-ask-to-become-an-issuer-and-wait-for-approval)

[Step 5. Issue a credential
[5](#step-5.-issue-a-credential)](#step-5.-issue-a-credential)

[Step 6. The holder presents it to a verifier
[6](#step-6.-the-holder-presents-it-to-a-verifier)](#step-6.-the-holder-presents-it-to-a-verifier)

[Step 7. Verify (anyone can do this; no key needed)
[6](#step-7.-verify-anyone-can-do-this-no-key-needed)](#step-7.-verify-anyone-can-do-this-no-key-needed)

[Step 8. Revoke or suspend
[6](#step-8.-revoke-or-suspend)](#step-8.-revoke-or-suspend)

[Optional: track an asset
[6](#optional-track-an-asset)](#optional-track-an-asset)

[6. API reference [7](#api-reference)](#api-reference)

[7. Errors and limits [9](#errors-and-limits)](#errors-and-limits)

[8. Designing your app [10](#designing-your-app)](#designing-your-app)

[9. Checklist and help [10](#checklist-and-help)](#checklist-and-help)

[10. For organisers: the operator console
[12](#_Toc246925515)](#_Toc246925515)

[Sign in [12](#_Toc246925516)](#_Toc246925516)

[The dashboard [12](#_Toc246925517)](#_Toc246925517)

[Approve a new team [12](#_Toc246925518)](#_Toc246925518)

[Approve an API key [12](#_Toc246925519)](#_Toc246925519)

[Schemas and issuers [12](#_Toc246925520)](#_Toc246925520)

[Find anything [13](#_Toc246925521)](#_Toc246925521)

[Help a team [13](#_Toc246925522)](#_Toc246925522)

[Manage organisers (owners only) [13](#_Toc246925523)](#_Toc246925523)

[Activity log [13](#_Toc246925524)](#_Toc246925524)

[Your own password [14](#_Toc246925525)](#_Toc246925525)

# 1. What Sethu gives you

Sethu is a blockchain for trust: it records **who** (DIDs), **what kind
of claim** (schemas), **who may make that claim** (approved issuers) and
**whether a claim is still valid** (revocation). It never stores
personal data; the claims live inside signed credentials that your users
hold.

- **DID** (did:sethu:...): a digital identity for a person, organisation
  or thing. The platform creates and keeps its signing key, so you never
  handle private keys.

- **Schema**: the shape of a credential (for example: name, district,
  income band). Registered by a team, then **approved by an organiser**.

- **Issuer**: a DID allowed to issue one schema. You request it; **an
  organiser approves it**.

- **Credential**: a signed string the issuer gives a holder. Claims
  listed as disclosable can be revealed one by one (selective
  disclosure).

- **Presentation**: what a holder shows a verifier, revealing only the
  claims they choose.

- **Verification**: anyone can check a credential or presentation; no
  API key needed.

- **Asset**: an item (craft, document, product) whose creation and
  ownership transfers are recorded on chain.

A typical use case has three parties: an **issuer** (university,
government office, guild), a **holder** (student, citizen, artisan) and
a **verifier** (employer, bank, buyer). Your app plays one or more of
them through the API.

# 2. Register your team

1.  Open **https://console.13-126-76-180.sslip.io/signup**.

2.  Enter your **team name**, **contact name**, **email** and a
    **password** (at least 12 characters). This email and password are
    your team's console login.

3.  Submit. The console then shows your **recovery code** (like
    X7K9-M2PQ-4RTW) once: copy it somewhere safe, such as a password
    manager. It is the only way to reset a forgotten password yourself.
    Your account is now pending. Tell an organiser your team name; they
    approve it in the operator console.

4.  Once approved, sign in at
    **https://console.13-126-76-180.sslip.io/signin**. You land in your
    team workspace.

> **Note:** Sign-up and sign-in work only through the console. The API
> address answers 404 for /v1/signup and /v1/session. Your code never
> uses the password; it uses the API key. **Forgot your password?**
> Click **Forgot password?** on the sign-in page and enter your email,
> your recovery code and a new password; you then get a new recovery
> code to save (the old one stops working). Lost the code too? Ask an
> organiser to reset your password.

# 3. Get your API key

1.  In the team console, open **API keys**.

2.  Enter a label (for example backend) and click **Create**.

3.  The key (sk_sethu\_...) is shown **once**. Copy it now and keep it
    somewhere safe.

4.  The key starts as **pending**. Ask an organiser to approve it. Until
    then every API call with it answers **401**.

5.  When the page shows the key as **active**, you are ready.

### Keep the key safe

- Treat it like a password: never commit it to Git, paste it in chat, or
  put it in browser / mobile front-end code.

- Call the Sethu API only from your **server**. Your front end talks to
  your server; your server talks to Sethu.

- Store it in an environment variable, for example SETHU_API_KEY.

- If it leaks, revoke it on the API keys page, create a new one and ask
  for approval again.

### Check that it works

> export SETHU_API=https://api.13-126-76-180.sslip.io
>
> export SETHU_API_KEY=sk_sethu\_...your key...
>
> curl -s \$SETHU_API/health
>
> curl -s \$SETHU_API/v1/dids -H "Authorization: Bearer \$SETHU_API_KEY"

The second call returns {"dids": \[\]} for a new team. A **401** means
the key is still pending, mistyped, or revoked.

# 4. How to call the API

- Base URL: https://api.13-126-76-180.sslip.io

- Authentication: header Authorization: Bearer \<your API key\> on every
  /v1/... call except the public ones.

- Bodies are JSON: header Content-Type: application/json, at most 256
  KiB.

- Errors are JSON: {"error": {"code": "...", "message": "...", "detail":
  {...}}} (see section 7).

- Writes (create DID, register schema, issue, revoke, transfer) wait for
  the chain to commit, so each takes a second or two.

- Try any call in the browser: open
  **https://api.13-126-76-180.sslip.io/docs**, click **Authorize**,
  paste your key, then **Try it out**.

- Prefer TypeScript? The organisers can give you the @sethu/sdk package;
  it has one method per route and a verifyCredential helper.

# 5. Build your use case: the full flow

This walk-through uses curl so it works from any language. Replace the
values in angle brackets with what the previous call returned. The flow:
create DIDs → register a schema → wait for approval → become an issuer →
wait for approval → issue → present → verify → revoke.

## Step 1. Create an issuer DID and a holder DID

> curl -s -X POST \$SETHU_API/v1/dids \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY" \\
>
> -H "Content-Type: application/json" \\
>
> -d '{"subject_type":"Organization","label":"Demo
> University","role":"issuer"}'
>
> curl -s -X POST \$SETHU_API/v1/dids \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY" \\
>
> -H "Content-Type: application/json" \\
>
> -d '{"subject_type":"Human","label":"Test Student","role":"holder"}'

Each answer contains "did": "did:sethu:...". Keep both: \<ISSUER_DID\>
and \<HOLDER_DID\>. In a real app you create one holder DID per end user
and store it next to the user in your own database.

## Step 2. Register a schema

A schema is a JSON Schema (draft 2020-12, type: object) for the claims,
plus the list of top-level claims the holder may reveal one by one.
Schema ids are unique across the whole chain, so add your team name or a
random suffix.

> curl -s -X POST \$SETHU_API/v1/schemas \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY" \\
>
> -H "Content-Type: application/json" \\
>
> -d '{
>
> "schema_id": "teamx-degree-v1",
>
> "name": "Degree",
>
> "version": "1.0.0",
>
> "credential_type": "DegreeCredential",
>
> "author_did": "\<ISSUER_DID\>",
>
> "json_schema": {
>
> "\$schema": "https://json-schema.org/draft/2020-12/schema",
>
> "type": "object",
>
> "properties": {
>
> "name": { "type": "string" },
>
> "degree": { "type": "string" },
>
> "grade": { "type": "string" }
>
> },
>
> "required": \["name", "degree", "grade"\]
>
> },
>
> "disclosable": \["degree", "grade"\]
>
> }'
>
> **Tip:** With a non-empty disclosable list you get an SD-JWT
> credential (selective disclosure). An empty list gives a plain signed
> VC-JWT. You can also build schemas visually on the console's
> **Schemas** page.

## Step 3. Wait for the organiser to approve the schema

Tell an organiser your schema id. Poll until status is active:

> curl -s \$SETHU_API/v1/schemas/teamx-degree-v1 \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY"

Approved schemas are shared: GET /v1/schemas/approved lists every
team's, and you may issue against another team's schema too (after step
4).

## Step 4. Ask to become an issuer, and wait for approval

> curl -s -X POST \$SETHU_API/v1/issuers \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY" \\
>
> -H "Content-Type: application/json" \\
>
> -d '{"issuer_did":"\<ISSUER_DID\>","schema_id":"teamx-degree-v1"}'
>
> \# poll until "status": "Approved"
>
> curl -s \$SETHU_API/v1/issuers/\<ISSUER_DID\>/schemas/teamx-degree-v1
> \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY"

Send the organiser the issuer DID and schema id. Status goes Requested →
Approved.

## Step 5. Issue a credential

> curl -s -X POST \$SETHU_API/v1/credentials \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY" \\
>
> -H "Content-Type: application/json" \\
>
> -d '{
>
> "issuer_did": "\<ISSUER_DID\>",
>
> "schema_id": "teamx-degree-v1",
>
> "holder_did": "\<HOLDER_DID\>",
>
> "claims": { "name": "Test Student", "degree": "B.Tech", "grade": "A" }
>
> }'

The answer has credential_id (a urn:uuid:...), format and the signed
credential string. The platform stores it for both the issuer and the
holder DID of your team.

## Step 6. The holder presents it to a verifier

The verifier gives the holder a fresh **nonce** (random, single use) and
its **audience** name. The holder reveals only the claims in disclose;
everything else stays hidden.

> curl -s -X POST \$SETHU_API/v1/presentations \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY" \\
>
> -H "Content-Type: application/json" \\
>
> -d '{
>
> "credential_id": "\<CREDENTIAL_ID\>",
>
> "holder_did": "\<HOLDER_DID\>",
>
> "disclose": \["degree"\],
>
> "nonce": "n-7f3a9c1e",
>
> "audience": "employer.example"
>
> }'

The answer is {"format": "vc+sd-jwt", "presentation": "..."}. Send the
presentation string to the verifier (as JSON, a link or a QR code).

## Step 7. Verify (anyone can do this; no key needed)

> curl -s -X POST \$SETHU_API/v1/verify \\
>
> -H "Content-Type: application/json" \\
>
> -d '{
>
> "credential": "\<PRESENTATION\>",
>
> "nonce": "n-7f3a9c1e",
>
> "audience": "employer.example"
>
> }'

The report has valid (true only if every check passed), the revealed
claims, and checks in this order: format, signature, issuer_did_active,
issuer_approved, schema_match, validity_period, revocation_status,
suspension_status, holder_binding. Always check the same nonce and
audience you handed out, and never accept a nonce twice.

## Step 8. Revoke or suspend

> curl -s -X POST "\$SETHU_API/v1/credentials/\<CREDENTIAL_ID\>/revoke"
> \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY"

Verify the same presentation again: valid is now false and only
revocation_status fails. Revocation is permanent; use /suspend and
/reinstate for a reversible hold.

## Optional: track an asset

For provenance use cases (crafts, products, documents) record an item
and its transfers. Hashes are 0x + 64 lowercase hex characters (SHA-256
of your metadata JSON and of the media file).

> curl -s -X POST \$SETHU_API/v1/assets \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY" \\
>
> -H "Content-Type: application/json" \\
>
> -d '{"asset_id":"teamx-item-001","creator_did":"\<ARTISAN_DID\>",
>
> "metadata_hash":"0x\<64 hex\>","media_hash":"0x\<64 hex\>"}'
>
> curl -s -X POST \$SETHU_API/v1/assets/teamx-item-001/transfer \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY" \\
>
> -H "Content-Type: application/json" \\
>
> -d '{"new_owner_did":"\<BUYER_DID\>"}'
>
> curl -s \$SETHU_API/v1/assets/teamx-item-001/history \\
>
> -H "Authorization: Bearer \$SETHU_API_KEY"

# 6. API reference

All paths are relative to https://api.13-126-76-180.sslip.io. Fields
marked \* are required. Every route except the public group needs
Authorization: Bearer \<API key\>. Full request and response schemas,
and every error code, are in the Swagger UI at
https://api.13-126-76-180.sslip.io/docs.

### Public (no key needed)

| **Method** | **Path**             | **What it does**                                       | **Body / query**              |
|------------|----------------------|--------------------------------------------------------|-------------------------------|
| GET        | /health              | Platform up, chain reachable                           | —                             |
| GET        | /docs                | Interactive Swagger UI (try every call in the browser) | —                             |
| GET        | /openapi.yaml        | The full machine-readable API spec                     | —                             |
| GET        | /v1/resolve/{did}    | Resolve any DID to its DID document                    | —                             |
| POST       | /v1/verify           | Verify a credential or presentation                    | credential\*, nonce, audience |
| GET        | /schemas/{schema_id} | A registered schema document, byte for byte            | —                             |
| GET        | /status/{list_id}    | Revocation/suspension status list credential           | —                             |

### DIDs (identities)

| **Method** | **Path**                  | **What it does**                         | **Body / query**                                                                               |
|------------|---------------------------|------------------------------------------|------------------------------------------------------------------------------------------------|
| POST       | /v1/dids                  | Create a DID; the platform keeps its key | subject_type\* (Human \| Organization \| NonHuman), label, role (issuer \| holder \| verifier) |
| GET        | /v1/dids                  | List your team's DIDs                    | —                                                                                              |
| GET        | /v1/dids/{did}            | One of your DIDs, with its DID document  | —                                                                                              |
| PUT        | /v1/dids/{did}/label      | Rename the DID (for your team only)      | label\*                                                                                        |
| PUT        | /v1/dids/{did}/role       | Change its role label                    | role\*                                                                                         |
| PUT        | /v1/dids/{did}/services   | Replace its service endpoints            | services\* \[{service_id, service_type, endpoint}\]                                            |
| POST       | /v1/dids/{did}/deactivate | Deactivate the DID (permanent)           | —                                                                                              |

### Schemas (credential types)

| **Method** | **Path**                | **What it does**                                         | **Body / query**                                                                              |
|------------|-------------------------|----------------------------------------------------------|-----------------------------------------------------------------------------------------------|
| POST       | /v1/schemas             | Register a schema (starts pending)                       | schema_id\*, name\*, version\*, credential_type\*, author_did\*, json_schema\*, disclosable\* |
| GET        | /v1/schemas             | Your team's schemas and their status                     | —                                                                                             |
| GET        | /v1/schemas/approved    | Every team's approved schemas (reuse them!)              | —                                                                                             |
| GET        | /v1/schemas/{schema_id} | A schema's status: pending / active / rejected / revoked | —                                                                                             |

### Issuers

| **Method** | **Path**                                     | **What it does**                   | **Body / query**          |
|------------|----------------------------------------------|------------------------------------|---------------------------|
| POST       | /v1/issuers                                  | Ask for your DID to issue a schema | issuer_did\*, schema_id\* |
| GET        | /v1/issuers/{issuer_did}/schemas/{schema_id} | Requested / Approved / Revoked     | —                         |

### Credentials

| **Method** | **Path**                                  | **What it does**                         | **Body / query**                                                          |
|------------|-------------------------------------------|------------------------------------------|---------------------------------------------------------------------------|
| POST       | /v1/credentials                           | Issue a credential (platform signs it)   | issuer_did\*, schema_id\*, holder_did\*, claims\*, valid_until (RFC 3339) |
| GET        | /v1/credentials                           | Credentials you issued or hold           | query: role\* (issued \| held), did                                       |
| GET        | /v1/credentials/{credential_id}           | One credential                           | —                                                                         |
| GET        | /v1/credentials/{credential_id}/export    | As a file or QR payload                  | —                                                                         |
| POST       | /v1/credentials/import                    | Store a credential issued elsewhere      | credential\*                                                              |
| GET        | /v1/credentials/{credential_id}/status    | Revoked / suspended, read from the chain | —                                                                         |
| POST       | /v1/credentials/{credential_id}/revoke    | Revoke (permanent)                       | —                                                                         |
| POST       | /v1/credentials/{credential_id}/suspend   | Suspend (reversible)                     | —                                                                         |
| POST       | /v1/credentials/{credential_id}/reinstate | Lift a suspension                        | —                                                                         |

### Presentations (sharing)

| **Method** | **Path**          | **What it does**                                         | **Body / query**                                               |
|------------|-------------------|----------------------------------------------------------|----------------------------------------------------------------|
| POST       | /v1/presentations | Holder shares a credential, revealing only chosen claims | credential_id\*, holder_did\*, disclose\*, nonce\*, audience\* |

### Assets (provenance of physical or digital items)

| **Method** | **Path**                           | **What it does**                       | **Body / query**                                                                             |
|------------|------------------------------------|----------------------------------------|----------------------------------------------------------------------------------------------|
| POST       | /v1/assets                         | Record a new asset on chain            | asset_id\*, creator_did\*, owner_did, metadata_hash\*, media_hash\*, metadata_uri, media_uri |
| GET        | /v1/assets/{asset_id}              | Current owner and hashes               | —                                                                                            |
| POST       | /v1/assets/{asset_id}/transfer     | Transfer to a new owner                | new_owner_did\*, expected_owner_did                                                          |
| GET        | /v1/assets/{asset_id}/history      | Creation and transfer events, in order | —                                                                                            |
| GET        | /v1/assets/{asset_id}/proof-bundle | Self-contained proof of the history    | —                                                                                            |

### Public Sethu node (read-only)

Verifiers that do not want to depend on the platform can read the chain
directly at https://node.13-126-76-180.sslip.io, for example GET
https://node.13-126-76-180.sslip.io/1.0/identifiers/\<did\> resolves a
DID.

# 7. Errors and limits

| **Status / code**       | **Meaning**                                               | **What to do**                                                                         |
|-------------------------|-----------------------------------------------------------|----------------------------------------------------------------------------------------|
| 401 UNAUTHORIZED        | Key missing, mistyped, pending approval, or revoked.      | Check the header and key; check the key is active on the API keys page.                |
| 400 VALIDATION_FAILED   | Your input is wrong; detail.errors lists the problems.    | Fix the fields named in the errors.                                                    |
| 404 NOT_FOUND           | No such record, or it belongs to another team.            | Check the id, and that you use your own team's DIDs.                                   |
| 409 SCHEMA_NOT_APPROVED | Schema still pending, or rejected / revoked.              | Wait for active; a rejected schema needs a new schema id.                              |
| 403 ISSUER_NOT_APPROVED | Issuing before asking to become an issuer of that schema. | Request issuer status (step 4) and wait for Approved.                                  |
| 422 CHAIN_REJECTED      | The chain refused the event; detail.chain_log says why.   | Usually a repeat (e.g. a second issuer request). Skip it or use a new id.              |
| 429 RATE_LIMITED        | Over your request budget. Nothing was done.               | Wait the Retry-After seconds, then retry. Slow down loops.                             |
| 502 CHAIN_UNAVAILABLE   | The chain did not answer in time.                         | Retry after a few seconds. A write may still have committed: read before repeating it. |

- **Limits.** About **60 requests a minute** per team, counted across
  all your API keys and console sessions. Other limits protect the
  shared ledger and the public routes; over any limit you get 429
  RATE_LIMITED with Retry-After: wait that many seconds, then retry
  (never in a tight loop). Your team also has lifetime **quotas** (DIDs,
  issuer DIDs, schemas, credentials): over one you get 403
  QUOTA_EXCEEDED naming it; your console's Overview shows your usage,
  and the organisers can raise a quota for a genuine project. A key that
  keeps hammering the limits, or keeps creating DIDs without issuing
  credentials, is paused automatically (403 KEY_PAUSED); ask the
  organisers to resume it.

- Request bodies at most 256 KiB. Whole numbers in claims at most 2^53 −
  1; send bigger values as strings.

- Only top-level schema properties can be disclosable. format keywords
  in JSON Schema are not enforced.

# 8. Designing your app

- **Keep your own users.** Sethu does not manage your app's logins. Keep
  users, passwords and roles in your own database and map each user to
  the DID(s) you created for them.

- **One team key, server side.** All your users act through your server,
  which holds the API key.

- **Pick roles per screen.** Issuer screens issue and revoke; holder
  screens list credentials and create presentations; verifier screens
  create a nonce, receive a presentation and call /v1/verify.

- **Use selective disclosure.** Mark sensitive claims as disclosable and
  reveal only what the verifier needs (e.g. an income band, not the
  exact income).

- **Plan for the two approvals.** Register your schema and request
  issuer status early on the day; organisers approve them in batches.

- **Reuse schemas.** GET /v1/schemas/approved may already have what you
  need.

### Reference examples in the repository

- examples/e-governance: income certificates. Officer issues, citizen
  shares the income band only, bank verifies. Own database and logins.

- examples/education: degree credentials across an issuing team and a
  holder team, with revocation.

- apps/artisan-web: artisan provenance. Assets, ownership transfer,
  authenticity credentials, public verification page.

# 9. Checklist and help

1.  Team signed up and approved in the console.

2.  API key created, copied and approved (status active).

3.  GET /v1/dids answers 200 with your key.

4.  Issuer and holder DIDs created.

5.  Schema registered and approved (status active).

6.  Issuer request approved (status Approved).

7.  Issue → present → verify works end to end.

Stuck? Note the HTTP status, the error code and message, and the ids
involved (DID, schema id, credential id), and show them to an organiser.
Never share your API key or password with anyone, organisers included.
