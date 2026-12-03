// Nonce handling, verification and the single-use dispense lock.
// Sethu records permanent revocation; the lock that stops two simultaneous
// dispenses lives here, in our server. State is in memory until we add SQLite.
import { randomBytes } from "node:crypto";
import { evaluateCart, type Alert } from "./safety/engine.ts";
import type { SethuAdapter, VerifyResult } from "./sethu/index.ts";

const NONCE_TTL_MS = 10 * 60_000;

export interface AbuseAlert { at: string; pharmacy: string; drugName: string; scheduleClass: string; reason: string }

interface Request { audience: string; expiresAt: number; used: boolean }
interface Session { audience: string; presentation: string; nonce: string; claims: Record<string, any> }

export function createPharmacyService(sethu: SethuAdapter) {
  const requests = new Map<string, Request>();
  const sessions = new Map<string, Session>();
  /** prescriptionRef -> credentialId, written by the issuing side. Pharmacies never see it. */
  const issued = new Map<string, string>();
  const locks = new Set<string>();
  const abuse: AbuseAlert[] = [];

  return {
    abuseAlerts: () => [...abuse],
    registerIssued(prescriptionRef: string, credentialId: string) { issued.set(prescriptionRef, credentialId); },

    createRequest(audience: string) {
      const nonce = randomBytes(16).toString("hex");
      requests.set(nonce, { audience, expiresAt: Date.now() + NONCE_TTL_MS, used: false });
      return { nonce, audience };
    },

    async submit(nonce: string, presentation: string): Promise<{ ok: boolean; reason?: string; sessionId?: string; result?: VerifyResult }> {
      const req = requests.get(nonce);
      if (!req || req.used || req.expiresAt < Date.now()) return { ok: false, reason: "NONCE_UNKNOWN_USED_OR_EXPIRED" };
      req.used = true; // set before any await, so a nonce is never accepted twice
      const result = await sethu.verify({ credential: presentation, nonce, audience: req.audience });
      if (!result.valid) {
        if (result.failedChecks.includes("revocation_status")) {
          abuse.push({
            at: new Date().toISOString(), pharmacy: req.audience,
            drugName: String(result.claims.drugName ?? "unknown"),
            scheduleClass: String(result.claims.scheduleClass ?? "unknown"),
            reason: "ALREADY_DISPENSED_OR_CANCELLED",
          });
        }
        return { ok: false, reason: result.failedChecks.join(",") || "INVALID", result };
      }
      // No safety flags shared means no clash check, so we refuse to proceed.
      if (typeof result.claims.clinicalSafetyFlags !== "string") return { ok: false, reason: "SAFETY_FLAGS_NOT_SHARED", result };
      sessions.set(nonce, { audience: req.audience, presentation, nonce, claims: result.claims });
      return { ok: true, sessionId: nonce, result };
    },

    checkCart(sessionId: string, otcItems: string[]): Alert[] {
      const s = sessions.get(sessionId);
      if (!s) throw new Error("No verified session");
      return evaluateCart({ prescribedDrug: String(s.claims.drugName), flags: String(s.claims.clinicalSafetyFlags), otcItems });
    },

    async dispense(sessionId: string, otcItems: string[]): Promise<{ ok: boolean; reason?: string; alerts?: Alert[] }> {
      const s = sessions.get(sessionId);
      if (!s) return { ok: false, reason: "NO_VERIFIED_SESSION" };
      const alerts = this.checkCart(sessionId, otcItems);
      if (alerts.length) return { ok: false, reason: "SAFETY_CLASH", alerts };
      const ref = String(s.claims.prescriptionRef);
      const credentialId = issued.get(ref);
      if (!credentialId) return { ok: false, reason: "UNKNOWN_PRESCRIPTION" };
      if (locks.has(ref)) return { ok: false, reason: "ALREADY_DISPENSING_OR_DISPENSED" };
      locks.add(ref); // taken synchronously: a second request cannot slip in
      try {
        const before = await sethu.getStatus(credentialId);
        if (before.revoked || before.suspended) {
          locks.delete(ref);
          return { ok: false, reason: before.revoked ? "REVOKED" : "SUSPENDED" };
        }
        await sethu.revoke(credentialId);
      } catch (err) {
        // The write may have committed even though the reply failed: read first.
        // If we cannot read either, keep the lock (fail closed).
        const after = await sethu.getStatus(credentialId).catch(() => null);
        if (!after?.revoked) {
          if (after) locks.delete(ref);
          return { ok: false, reason: `DISPENSE_FAILED: ${(err as Error).message}` };
        }
      }
      sessions.delete(sessionId);
      return { ok: true };
    },
  };
}
