// The four stage moments, offline, against the mock.
import { createMockSethu } from "../src/lib/sethu/mock.ts";
import { createPharmacyService } from "../src/lib/pharmacy.ts";
import { auditRequest } from "../src/lib/privacy.ts";
import { sampleClaims, schemaFile } from "./common.ts";

const sethu = createMockSethu();
const pharmacy = createPharmacyService(sethu);
const issuer = await sethu.createDid({ subjectType: "Human", label: "Dr Meera", role: "issuer" });
const holder = await sethu.createDid({ subjectType: "Human", label: "Arjun", role: "holder" });
await sethu.registerSchema({ schema_id: "demo", ...schemaFile() });
await sethu.requestIssuer(issuer.did, "demo");

console.log("MOCK MODE (no real cryptography)\n\n1. ISSUE");
const cred = await sethu.issueCredential({ issuerDid: issuer.did, holderDid: holder.did, schemaId: "demo", claims: sampleClaims("RX-0001") });
pharmacy.registerIssued("RX-0001", cred.credentialId, { drugName: "Alprazolam 0.5mg", scheduleClass: "H1" });
console.log("   credential", cred.credentialId);

console.log("2. HIDE PII");
const audit = auditRequest(["clinicalSafetyFlags", "patientFullName", "diagnosis", "patientPhone"], "H1");
console.log("   over-ask:", audit.excessive.join(", "));

async function scan(audience: string) {
  const { nonce } = pharmacy.createRequest(audience);
  const { presentation } = await sethu.present({ credentialId: cred.credentialId, holderDid: holder.did, disclose: audit.safePreset, nonce, audience });
  return pharmacy.submit(nonce, presentation);
}

console.log("3. CLASH CHECK + LOCK (Pharmacy A)");
const a = await scan("pharmacy-a");
console.log("   verified:", a.ok, "| fields seen:", Object.keys(a.result!.claims).join(", "));
const clash = await pharmacy.dispense(a.sessionId!, ["Aspirin 300mg"]);
console.log("   with aspirin:", clash.reason, "-", clash.alerts?.[0].message);
console.log("   without aspirin: dispensed =", (await pharmacy.dispense(a.sessionId!, [])).ok);

console.log("4. BLOCK REUSE (Pharmacy B)");
const b = await scan("pharmacy-b");
console.log("   accepted:", b.ok, "| failed check:", b.reason);
console.log("   regulator feed:", pharmacy.abuseAlerts());
