// Patient (holder) wallet: list credentials, read a pharmacy's request, share
// with selective disclosure. Every share writes a consent receipt.
import { readFileSync } from "node:fs";
import { getApp } from "@/lib/server/app.ts";
import { body, handle, HttpError, requireUser } from "@/lib/server/http.ts";
import { auditRequest } from "@/lib/privacy.ts";
import { nowIso } from "@/lib/db.ts";

const DISCLOSABLE: string[] = JSON.parse(readFileSync("schema/prescription.schema.json", "utf8")).disclosable;

export const GET = handle(async (req) => {
  const me = await requireUser("patient");
  const app = await getApp();
  const wallet = (app.db.prepare(`SELECT w.credential_id, w.prescription_ref, w.format, w.claims_json, w.issued_at, p.status, p.status_at
      FROM wallet_credentials w JOIN prescriptions p ON p.prescription_ref = w.prescription_ref
      WHERE w.holder_user_id = ? ORDER BY w.issued_at DESC`).all(me.id) as any[])
    .map(({ claims_json, ...w }) => ({ ...w, claims: JSON.parse(claims_json) }));
  const receipts = app.db.prepare(`SELECT audience, nonce, requested_json, disclosed_json, over_ask_json, created_at, credential_id
      FROM consent_receipts WHERE patient_user_id = ? ORDER BY id DESC LIMIT 20`).all(me.id);

  const nonce = new URL(req.url).searchParams.get("nonce");
  let request = null;
  if (nonce) {
    const n = app.pharmacy.nonceInfo(nonce);
    if (!n) throw new HttpError(404, "Unknown request code");
    const ph = app.db.prepare("SELECT display_name FROM users WHERE id = ?").get(n.pharmacyId) as any;
    request = { nonce, audience: n.audience, pharmacy: ph?.display_name ?? n.audience, requested: n.requested,
      expiresAt: n.expiresAt, used: n.used, expired: n.expiresAt < Date.now() };
  }
  return { me: { name: me.display_name, did: me.did }, disclosable: DISCLOSABLE, wallet, receipts, request };
});

export const POST = handle(async (req) => {
  const me = await requireUser("patient");
  const app = await getApp();
  const b = await body<{ action: string; nonce: string; credentialId: string; disclose: string[] }>(req);
  if (b.action !== "present") throw new HttpError(400, "Unknown action");

  const w = app.db.prepare("SELECT * FROM wallet_credentials WHERE credential_id = ? AND holder_user_id = ?").get(String(b.credentialId), me.id) as any;
  if (!w) throw new HttpError(404, "Not in your wallet");
  const n = app.pharmacy.nonceInfo(String(b.nonce));
  if (!n || n.used || n.expiresAt < Date.now()) throw new HttpError(400, "This request code is unknown, used or expired. Ask the pharmacy for a new QR.");
  const disclose = (Array.isArray(b.disclose) ? b.disclose : []).filter((f) => DISCLOSABLE.includes(f));
  const claims = JSON.parse(w.claims_json);
  const audit = auditRequest(n.requested, String(claims.scheduleClass));

  const { presentation } = await app.sethu.present({ credentialId: w.credential_id, holderDid: me.did!, disclose, nonce: n.nonce, audience: n.audience });
  app.db.prepare(`INSERT INTO consent_receipts (patient_user_id, credential_id, audience, nonce, requested_json, disclosed_json, over_ask_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(me.id, w.credential_id, n.audience, n.nonce, JSON.stringify(n.requested),
    JSON.stringify(disclose), JSON.stringify(audit.excessive), nowIso());

  // Deliver to the pharmacy that created the nonce (as if the wallet posted to its endpoint).
  const out = await app.pharmacy.submit(n.nonce, presentation);
  return { delivered: true, accepted: out.ok, reason: out.reason ?? null, failedChecks: out.result?.failedChecks ?? [], disclosed: disclose, presentation };
});
