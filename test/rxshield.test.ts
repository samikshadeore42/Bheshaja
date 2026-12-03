import { test } from "node:test";
import assert from "node:assert/strict";
import { createMockSethu } from "../src/lib/sethu/mock.ts";
import { createLiveSethu } from "../src/lib/sethu/live.ts";
import { normalizeVerify } from "../src/lib/sethu/normalize.ts";
import { createPharmacyService } from "../src/lib/pharmacy.ts";
import { evaluateCart } from "../src/lib/safety/engine.ts";
import { auditRequest } from "../src/lib/privacy.ts";
import { sampleClaims, schemaFile } from "../scripts/common.ts";

async function world() {
  const sethu = createMockSethu();
  const pharmacy = createPharmacyService(sethu);
  await sethu.registerSchema({ schema_id: "s", ...schemaFile() });
  await sethu.requestIssuer("did:i", "s");
  const cred = await sethu.issueCredential({ issuerDid: "did:i", holderDid: "did:h", schemaId: "s", claims: sampleClaims("RX-1") });
  pharmacy.registerIssued("RX-1", cred.credentialId);
  const scan = async (audience: string, disclose = ["clinicalSafetyFlags"]) => {
    const { nonce } = pharmacy.createRequest(audience);
    const { presentation } = await sethu.present({ credentialId: cred.credentialId, holderDid: "did:h", disclose, nonce, audience });
    return { nonce, presentation, out: await pharmacy.submit(nonce, presentation) };
  };
  return { sethu, pharmacy, scan };
}

test("hidden fields never reach the pharmacy", async () => {
  const { scan } = await world();
  const { out } = await scan("a");
  assert.equal(out.ok, true);
  for (const f of ["diagnosis", "patientPhone", "doctorPrivateNotes", "patientFullName"]) assert.ok(!(f in out.result!.claims), f);
});

test("a nonce is accepted once", async () => {
  const { pharmacy, scan } = await world();
  const s = await scan("a");
  assert.equal((await pharmacy.submit(s.nonce, s.presentation)).reason, "NONCE_UNKNOWN_USED_OR_EXPIRED");
});

test("a copied presentation fails at another pharmacy", async () => {
  const { pharmacy, scan } = await world();
  const s = await scan("a");
  const other = pharmacy.createRequest("b");
  assert.match((await pharmacy.submit(other.nonce, s.presentation)).reason!, /holder_binding/);
});

test("withholding safety flags blocks dispensing", async () => {
  const { scan } = await world();
  assert.equal((await scan("a", [])).out.reason, "SAFETY_FLAGS_NOT_SHARED");
});

test("two simultaneous dispenses: exactly one wins", async () => {
  const { pharmacy, scan } = await world();
  const a = await scan("a");
  const b = await scan("b");
  const results = await Promise.all([pharmacy.dispense(a.out.sessionId!, []), pharmacy.dispense(b.out.sessionId!, [])]);
  assert.equal(results.filter((r) => r.ok).length, 1);
});

test("reuse after dispense is blocked and logged without patient data", async () => {
  const { pharmacy, scan } = await world();
  const a = await scan("a");
  await pharmacy.dispense(a.out.sessionId!, []);
  assert.match((await scan("b")).out.reason!, /revocation_status/);
  const log = JSON.stringify(pharmacy.abuseAlerts());
  assert.equal(pharmacy.abuseAlerts().length, 1);
  assert.doesNotMatch(log, /Arjun|0000000000|Anxiety/);
});

test("clash rules", () => {
  const c = (prescribedDrug: string, flags: string, otcItems: string[]) => evaluateCart({ prescribedDrug, flags, otcItems });
  assert.equal(c("Alprazolam 0.5mg", "Anticoagulant:Warfarin", ["Aspirin 300mg"]).length, 1);
  assert.equal(c("Amoxicillin 500mg", "Allergy:Penicillin", [])[0].severity, "FATAL");
  assert.equal(c("Alprazolam 0.5mg", "none", ["Codeine syrup"]).length, 1);
  assert.equal(c("Alprazolam 0.5mg", "Anticoagulant:Warfarin", ["Paracetamol 500mg"]).length, 0);
});

test("over-ask guard", () => {
  assert.deepEqual(auditRequest(["clinicalSafetyFlags", "diagnosis"], "H1").excessive, ["diagnosis"]);
});

test("verification parser fails closed", () => {
  assert.equal(normalizeVerify({}).valid, false);
  assert.equal(normalizeVerify({ valid: "true" }).valid, false);
});

test("live adapter: key on private routes only", async () => {
  const seen: [string, unknown][] = [];
  const fake = (async (url: string, init: any) => {
    seen.push([url, init.headers.Authorization]);
    return new Response(JSON.stringify({ valid: true, dids: [] }), { status: 200 });
  }) as unknown as typeof fetch;
  const live = createLiveSethu("https://example.test", "k", fake);
  await live.listDids();
  await live.verify({ credential: "c", nonce: "n", audience: "a" });
  assert.deepEqual(seen, [["https://example.test/v1/dids", "Bearer k"], ["https://example.test/v1/verify", undefined]]);
});
