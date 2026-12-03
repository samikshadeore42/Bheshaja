// One real end-to-end run: issue -> present -> verify -> revoke -> verify.
// Uses one credential of your quota. Saves raw replies to .sethu-samples/.
import { mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createSethu } from "../src/lib/sethu/index.ts";
import { loadState, requireSchemaId, sampleClaims } from "./common.ts";

const sethu = createSethu();
if (sethu.mode !== "live") throw new Error("Set MOCK_MODE=false in .env");
const { issuerDid, holderDid } = loadState();
if (!issuerDid || !holderDid) throw new Error("Run npm run sethu:setup first");

mkdirSync(".sethu-samples", { recursive: true });
const save = (name: string, v: unknown) => writeFileSync(`.sethu-samples/${name}.json`, JSON.stringify(v, null, 2));

const cred = await sethu.issueCredential({ issuerDid, holderDid, schemaId: requireSchemaId(), claims: sampleClaims(`RX-${Date.now()}`) });
console.log("issued", cred.credentialId, cred.format);

async function round(name: string) {
  const nonce = randomBytes(16).toString("hex");
  const audience = "pharmacy-a.rxshield.demo";
  const { presentation } = await sethu.present({ credentialId: cred.credentialId, holderDid: holderDid!, disclose: ["clinicalSafetyFlags"], nonce, audience });
  const v = await sethu.verify({ credential: presentation, nonce, audience });
  save(name, v.raw);
  console.log(name, { valid: v.valid, failed: v.failedChecks, revealed: Object.keys(v.claims) });
}

await round("verify-before");
save("status-before", await sethu.getStatus(cred.credentialId));
await sethu.revoke(cred.credentialId);
console.log("revoked");
// Open question: does Sethu allow presenting a revoked credential? This answers it.
await round("verify-after").catch((e) => console.log("after revoke:", e.message));
console.log("Share the files in .sethu-samples/ (test data only, no key) so the parser can be confirmed.");
