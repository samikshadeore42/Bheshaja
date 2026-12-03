// Nonce handling, verification, the single-use dispense lock and the doctor's
// emergency cancel. Sethu records permanent revocation; the lock that stops two
// simultaneous dispenses is the PRIMARY KEY of dispense_locks in our database.
import { randomBytes } from "node:crypto";
import { evaluateCart, type Alert } from "./safety/engine.ts";
import type { SethuAdapter, VerifyResult } from "./sethu/index.ts";
import { openDb, nowIso, type Db } from "./db.ts";

export const NONCE_TTL_MS = 10 * 60_000;

export interface AbuseAlert { at: string; pharmacy: string; drugName: string; scheduleClass: string; reason: string }
export interface IssuedInfo { drugName?: string; scheduleClass?: string; doctorUserId?: string; patientUserId?: string; pdfCid?: string }

const rand = (n = 16) => randomBytes(n).toString("hex");

export function createPharmacyService(sethu: SethuAdapter, db: Db = openDb()) {
  const q = {
    insertRx: db.prepare(`INSERT INTO prescriptions (prescription_ref, credential_id, doctor_user_id, patient_user_id, drug_name, schedule_class, pdf_cid, created_at)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
    rxByRef: db.prepare(`SELECT * FROM prescriptions WHERE prescription_ref = ?`),
    rxStatus: db.prepare(`UPDATE prescriptions SET status = ?, status_at = ? WHERE prescription_ref = ?`),
    insertNonce: db.prepare(`INSERT INTO nonces (nonce, audience, pharmacy_id, requested_json, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)`),
    nonce: db.prepare(`SELECT * FROM nonces WHERE nonce = ?`),
    // Atomic single use: only one caller can flip used_at from NULL.
    useNonce: db.prepare(`UPDATE nonces SET used_at = ? WHERE nonce = ? AND used_at IS NULL AND expires_at > ?`),
    outcome: db.prepare(`UPDATE nonces SET outcome_json = ? WHERE nonce = ?`),
    insertSession: db.prepare(`INSERT INTO sessions (session_id, nonce, pharmacy_id, claims_json, checks_json, created_at) VALUES (?, ?, ?, ?, ?, ?)`),
    session: db.prepare(`SELECT * FROM sessions WHERE session_id = ? AND closed_at IS NULL`),
    closeSession: db.prepare(`UPDATE sessions SET closed_at = ? WHERE session_id = ?`),
    lock: db.prepare(`INSERT OR IGNORE INTO dispense_locks (prescription_ref, session_id, pharmacy_id, state, locked_at) VALUES (?, ?, ?, ?, ?)`),
    lockState: db.prepare(`UPDATE dispense_locks SET state = ? WHERE prescription_ref = ?`),
    unlock: db.prepare(`DELETE FROM dispense_locks WHERE prescription_ref = ? AND state = 'pending'`),
    getLock: db.prepare(`SELECT * FROM dispense_locks WHERE prescription_ref = ?`),
    insertAbuse: db.prepare(`INSERT INTO abuse_alerts (at, pharmacy, drug_name, schedule_class, reason) VALUES (?, ?, ?, ?, ?)`),
    abuse: db.prepare(`SELECT at, pharmacy, drug_name AS drugName, schedule_class AS scheduleClass, reason FROM abuse_alerts ORDER BY id DESC`),
  };

  /** Take the lock, revoke on Sethu, then record the outcome. Shared by dispense and cancel. */
  async function lockAndRevoke(ref: string, state: "dispensed" | "cancelled", sessionId: string | null, pharmacyId: string | null) {
    const rx = q.rxByRef.get(ref) as any;
    if (!rx) return { ok: false, reason: "UNKNOWN_PRESCRIPTION" };
    if (q.lock.run(ref, sessionId, pharmacyId, "pending", nowIso()).changes !== 1) {
      const held = q.getLock.get(ref) as any;
      return { ok: false, reason: held?.state === "cancelled" ? "CANCELLED_BY_DOCTOR" : "ALREADY_DISPENSING_OR_DISPENSED" };
    }
    const finish = () => { q.lockState.run(state, ref); q.rxStatus.run(state, nowIso(), ref); };
    try {
      const before = await sethu.getStatus(rx.credential_id);
      if (before.revoked || before.suspended) {
        q.unlock.run(ref);
        return { ok: false, reason: before.revoked ? "REVOKED" : "SUSPENDED" };
      }
      await sethu.revoke(rx.credential_id);
    } catch (err) {
      // The write may have committed even though the reply failed: read first.
      // If we cannot read either, keep the lock (fail closed).
      const after = await sethu.getStatus(rx.credential_id).catch(() => null);
      if (!after?.revoked) {
        if (after) q.unlock.run(ref);
        return { ok: false, reason: `REVOKE_FAILED: ${(err as Error).message}` };
      }
    }
    finish();
    return { ok: true };
  }

  function getSession(sessionId: string, pharmacyId?: string) {
    const s = q.session.get(sessionId) as any;
    if (!s || (pharmacyId && s.pharmacy_id !== pharmacyId)) return null;
    return { ...s, claims: JSON.parse(s.claims_json) as Record<string, unknown> };
  }

  return {
    db,
    abuseAlerts: () => q.abuse.all().map((r) => ({ ...r })) as unknown as AbuseAlert[],

    registerIssued(prescriptionRef: string, credentialId: string, info: IssuedInfo = {}) {
      q.insertRx.run(prescriptionRef, credentialId, info.doctorUserId ?? null, info.patientUserId ?? null,
        info.drugName ?? "unknown", info.scheduleClass ?? "unknown", info.pdfCid ?? null, nowIso());
    },

    prescription: (ref: string) => q.rxByRef.get(ref) as any,

    /** A logged-in pharmacy asks for a presentation. audience defaults to the pharmacy id. */
    createRequest(audience: string, pharmacyId = audience, requested: string[] = ["clinicalSafetyFlags"]) {
      const nonce = rand();
      const now = Date.now();
      q.insertNonce.run(nonce, audience, pharmacyId, JSON.stringify(requested), now, now + NONCE_TTL_MS);
      return { nonce, audience, requested, expiresAt: now + NONCE_TTL_MS };
    },

    nonceInfo(nonce: string) {
      const n = q.nonce.get(nonce) as any;
      return n ? { nonce, audience: n.audience as string, pharmacyId: n.pharmacy_id as string,
        requested: JSON.parse(n.requested_json) as string[], expiresAt: n.expires_at as number, used: n.used_at != null,
        outcome: n.outcome_json ? (JSON.parse(n.outcome_json) as { ok: boolean; reason?: string; sessionId?: string; valid: boolean; failedChecks: string[]; claims: Record<string, unknown> }) : null } : null;
    },

    async submit(nonce: string, presentation: string): Promise<{ ok: boolean; reason?: string; sessionId?: string; result?: VerifyResult }> {
      const req = q.nonce.get(nonce) as any;
      // Mark used before any await, so a nonce is never accepted twice.
      if (!req || q.useNonce.run(Date.now(), nonce, Date.now()).changes !== 1) return { ok: false, reason: "NONCE_UNKNOWN_USED_OR_EXPIRED" };
      const result = await sethu.verify({ credential: presentation, nonce, audience: req.audience });
      const out = (o: { ok: boolean; reason?: string; sessionId?: string }) => {
        q.outcome.run(JSON.stringify({ ...o, valid: result.valid, failedChecks: result.failedChecks, claims: result.claims }), nonce);
        return { ...o, result };
      };
      if (!result.valid) {
        if (result.failedChecks.includes("revocation_status")) {
          // Drug and schedule only. Prefer our own record over whatever the reply revealed.
          const rx = result.claims.prescriptionRef ? (q.rxByRef.get(String(result.claims.prescriptionRef)) as any) : null;
          const reason = rx?.status === "cancelled" ? "CANCELLED_BY_DOCTOR" : rx?.status === "dispensed" ? "ALREADY_DISPENSED" : "REVOKED";
          q.insertAbuse.run(nowIso(), req.audience,
            String(rx?.drug_name ?? result.claims.drugName ?? "unknown"),
            String(rx?.schedule_class ?? result.claims.scheduleClass ?? "unknown"), reason);
        }
        return out({ ok: false, reason: result.failedChecks.join(",") || "INVALID" });
      }
      // No safety flags shared means no clash check, so we refuse to proceed.
      if (typeof result.claims.clinicalSafetyFlags !== "string") return out({ ok: false, reason: "SAFETY_FLAGS_NOT_SHARED" });
      const sessionId = rand(24);
      q.insertSession.run(sessionId, nonce, req.pharmacy_id, JSON.stringify(result.claims), JSON.stringify(result.failedChecks), Date.now());
      return out({ ok: true, sessionId });
    },

    session: getSession,

    checkCart(sessionId: string, otcItems: string[], pharmacyId?: string): Alert[] {
      const s = getSession(sessionId, pharmacyId);
      if (!s) throw new Error("No verified session");
      return evaluateCart({ prescribedDrug: String(s.claims.drugName), flags: String(s.claims.clinicalSafetyFlags), otcItems });
    },

    async dispense(sessionId: string, otcItems: string[], pharmacyId?: string): Promise<{ ok: boolean; reason?: string; alerts?: Alert[] }> {
      const s = getSession(sessionId, pharmacyId);
      if (!s) return { ok: false, reason: "NO_VERIFIED_SESSION" };
      const alerts = evaluateCart({ prescribedDrug: String(s.claims.drugName), flags: String(s.claims.clinicalSafetyFlags), otcItems });
      if (alerts.length) return { ok: false, reason: "SAFETY_CLASH", alerts };
      const out = await lockAndRevoke(String(s.claims.prescriptionRef), "dispensed", sessionId, s.pharmacy_id);
      if (out.ok) q.closeSession.run(Date.now(), sessionId);
      return out;
    },

    /** Doctor's emergency cancel: same lock, so it cannot race a dispense. */
    cancel: (prescriptionRef: string) => lockAndRevoke(prescriptionRef, "cancelled", null, null),
  };
}

export type PharmacyService = ReturnType<typeof createPharmacyService>;
