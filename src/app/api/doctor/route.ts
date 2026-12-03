// Doctor (issuer): issue a prescription credential, list issued ones, emergency cancel.
import { randomBytes } from "node:crypto";
import { getApp } from "@/lib/server/app.ts";
import { body, handle, HttpError, requireUser } from "@/lib/server/http.ts";
import { simplePdf } from "@/lib/vault.ts";
import { nowIso } from "@/lib/db.ts";

export const GET = handle(async () => {
  const doc = await requireUser("doctor");
  const { db, schemaId, mode } = await getApp();
  const prescriptions = db.prepare(`SELECT p.prescription_ref, p.credential_id, p.drug_name, p.schedule_class, p.status, p.status_at, p.created_at,
      u.display_name AS patient FROM prescriptions p LEFT JOIN users u ON u.id = p.patient_user_id
      WHERE p.doctor_user_id = ? ORDER BY p.created_at DESC`).all(doc.id);
  const patients = db.prepare("SELECT id, display_name FROM users WHERE role = 'patient'").all();
  return { me: { name: doc.display_name, did: doc.did }, schemaId, mode, prescriptions, patients };
});

const FIELDS = ["drugName", "dosage", "scheduleClass", "clinicalSafetyFlags", "patientPhone", "diagnosis", "doctorPrivateNotes"] as const;

export const POST = handle(async (req) => {
  const doc = await requireUser("doctor");
  const app = await getApp();
  const b = await body(req);

  if (b.action === "cancel") {
    const rx = app.pharmacy.prescription(String(b.prescriptionRef));
    if (!rx || rx.doctor_user_id !== doc.id) throw new HttpError(404, "Not your prescription");
    return app.pharmacy.cancel(rx.prescription_ref);
  }

  if (b.action !== "issue") throw new HttpError(400, "Unknown action");
  const patient = app.db.prepare("SELECT id, display_name, did FROM users WHERE id = ? AND role = 'patient'").get(String(b.patientUserId)) as any;
  if (!patient?.did) throw new HttpError(400, "Unknown patient");
  for (const f of FIELDS) if (typeof b[f] !== "string" || !b[f].trim()) throw new HttpError(400, `Missing ${f}`);
  const quantity = Number(b.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 1000) throw new HttpError(400, "quantity must be a whole number");

  const prescriptionRef = `RX-${new Date().getFullYear()}-${randomBytes(4).toString("hex").toUpperCase()}`;
  // Tier 2: encrypted PDF. Only the ciphertext id goes into the credential.
  const pdf = simplePdf("RxShield prescription (TEST DATA - not a real prescription)", [
    `Ref: ${prescriptionRef}`, `Date: ${nowIso().slice(0, 10)}`, `Doctor: ${doc.display_name}`, `Patient: ${patient.display_name}`,
    `Drug: ${b.drugName}`, `Dosage: ${b.dosage}`, `Quantity: ${quantity}`, `Schedule: ${b.scheduleClass}`,
    `Diagnosis: ${b.diagnosis}`, `Notes: ${b.doctorPrivateNotes}`,
  ]);
  const { cid, key } = app.vault.put(pdf);

  const claims = {
    prescriptionRef, drugName: b.drugName.trim(), dosage: b.dosage.trim(), quantity,
    scheduleClass: b.scheduleClass.trim(), doctorLicenseTier: "NMC-DEMO", encryptedPdfCid: cid,
    clinicalSafetyFlags: b.clinicalSafetyFlags.trim(), patientFullName: patient.display_name,
    patientPhone: b.patientPhone.trim(), diagnosis: b.diagnosis.trim(), doctorPrivateNotes: b.doctorPrivateNotes.trim(),
  };
  const cred = await app.sethu.issueCredential({ issuerDid: doc.did!, holderDid: patient.did, schemaId: app.schemaId, claims });

  app.pharmacy.registerIssued(prescriptionRef, cred.credentialId, {
    drugName: claims.drugName, scheduleClass: claims.scheduleClass, doctorUserId: doc.id, patientUserId: patient.id, pdfCid: cid,
  });
  app.db.prepare("INSERT INTO pdf_keys (prescription_ref, cid, key_b64) VALUES (?, ?, ?)").run(prescriptionRef, cid, key.toString("base64"));
  app.db.prepare(`INSERT INTO wallet_credentials (credential_id, holder_user_id, prescription_ref, format, credential, claims_json, issued_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(cred.credentialId, patient.id, prescriptionRef, cred.format, cred.credential, JSON.stringify(claims), nowIso());
  return { ok: true, prescriptionRef, credentialId: cred.credentialId, format: cred.format, encryptedPdfCid: cid };
});
