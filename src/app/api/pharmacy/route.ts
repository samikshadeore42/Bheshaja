// Pharmacy (verifier): create a nonce QR, poll for the verified presentation,
// check the cart for clashes, dispense. Everything is bound to the logged-in pharmacy.
import { getApp } from "@/lib/server/app.ts";
import { body, handle, HttpError, requireUser } from "@/lib/server/http.ts";
import { SETHU_CHECKS } from "@/lib/sethu/index.ts";

const REQUESTABLE = ["clinicalSafetyFlags", "patientFullName", "patientPhone", "diagnosis", "doctorPrivateNotes"];

/** The nine checks as pass / fail. Our adapter reports failures, so the rest passed. */
function checkCard(failed: string[]) {
  return SETHU_CHECKS.map((name) => ({ name, passed: !failed.includes(name) }));
}

export const GET = handle(async (req) => {
  const ph = await requireUser("pharmacy");
  const app = await getApp();
  const nonce = new URL(req.url).searchParams.get("nonce");
  if (!nonce) return { me: { id: ph.id, name: ph.display_name }, mode: app.mode, requestable: REQUESTABLE };
  const n = app.pharmacy.nonceInfo(nonce);
  if (!n || n.pharmacyId !== ph.id) throw new HttpError(404, "Not your request");
  const o = n.outcome;
  return {
    nonce, requested: n.requested, expiresAt: n.expiresAt, used: n.used,
    outcome: o && {
      accepted: o.ok, reason: o.reason ?? null, sessionId: o.ok ? o.sessionId : undefined,
      valid: o.valid, checks: checkCard(o.failedChecks), revealed: o.claims,
      hidden: REQUESTABLE.filter((f) => !(f in (o.claims ?? {}))),
    },
  };
});

export const POST = handle(async (req) => {
  const ph = await requireUser("pharmacy");
  const app = await getApp();
  const b = await body(req);
  const items: string[] = Array.isArray(b.items) ? b.items.map(String).slice(0, 20) : [];

  switch (b.action) {
    case "request": {
      const requested = (Array.isArray(b.requested) ? b.requested : ["clinicalSafetyFlags"]).filter((f: string) => REQUESTABLE.includes(f));
      // Audience is the pharmacy's own id, so a presentation made for A fails holder_binding at B.
      return app.pharmacy.createRequest(ph.id, ph.id, requested);
    }
    case "cart":
      try { return { alerts: app.pharmacy.checkCart(String(b.sessionId), items, ph.id) }; }
      catch { throw new HttpError(404, "No verified session"); }
    case "dispense":
      return app.pharmacy.dispense(String(b.sessionId), items, ph.id);
    case "submit-copied": {
      // Demo of holder binding: paste a presentation that was made for someone else's nonce.
      const n = app.pharmacy.nonceInfo(String(b.nonce));
      if (!n || n.pharmacyId !== ph.id) throw new HttpError(404, "Not your request");
      const out = await app.pharmacy.submit(n.nonce, String(b.presentation ?? ""));
      return { accepted: out.ok, reason: out.reason };
    }
    default:
      throw new HttpError(400, "Unknown action");
  }
});
