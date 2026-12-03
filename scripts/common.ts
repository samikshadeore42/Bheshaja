import { readFileSync, writeFileSync, existsSync } from "node:fs";

export const STATE_FILE = ".sethu-state.json";
export interface State { issuerDid?: string; holderDid?: string }
export const loadState = (): State => (existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : {});
export const saveState = (s: State) => writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
export const schemaFile = () => JSON.parse(readFileSync(new URL("../schema/prescription.schema.json", import.meta.url), "utf8"));

export function requireSchemaId(): string {
  const id = process.env.SETHU_SCHEMA_ID;
  if (!id || id.includes("yourteam")) throw new Error("Set SETHU_SCHEMA_ID in .env (include your team name)");
  return id;
}

/** Made-up data only: the sandbox must never receive real personal data. */
export const sampleClaims = (ref: string) => ({
  prescriptionRef: ref, drugName: "Alprazolam 0.5mg", dosage: "1 tablet at night", quantity: 10,
  scheduleClass: "H1", doctorLicenseTier: "NMC-DEMO", encryptedPdfCid: "demo-cid-placeholder",
  clinicalSafetyFlags: "Anticoagulant:Warfarin", patientFullName: "Arjun Demo",
  patientPhone: "0000000000", diagnosis: "Anxiety (test data)", doctorPrivateNotes: "Test note",
});
