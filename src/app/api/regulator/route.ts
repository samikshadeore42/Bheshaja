// Regulator: abuse feed and the 3-tier storage inspector. Nothing returned here
// contains a patient name, phone, diagnosis or notes.
import { getApp } from "@/lib/server/app.ts";
import { body, handle, HttpError, requireUser } from "@/lib/server/http.ts";

const TABLES: { name: string; holdsPersonalData: boolean; what: string }[] = [
  { name: "users", holdsPersonalData: true, what: "Logins and the DID mapped to each user" },
  { name: "wallet_credentials", holdsPersonalData: true, what: "Patient's signed credentials (full claims, holder only)" },
  { name: "consent_receipts", holdsPersonalData: false, what: "Which field names were shared, with whom, when" },
  { name: "sessions", holdsPersonalData: true, what: "What a patient revealed to one pharmacy" },
  { name: "nonces", holdsPersonalData: true, what: "Single-use requests (outcome holds revealed claims)" },
  { name: "prescriptions", holdsPersonalData: false, what: "Ref, credential id, drug, schedule, status" },
  { name: "pdf_keys", holdsPersonalData: false, what: "AES-256-GCM keys for the Tier 2 blobs" },
  { name: "dispense_locks", holdsPersonalData: false, what: "One row per prescription: the dispense lock" },
  { name: "abuse_alerts", holdsPersonalData: false, what: "This feed: drug, schedule, pharmacy, reason" },
];

export const GET = handle(async () => {
  await requireUser("regulator");
  const app = await getApp();
  const alerts = app.pharmacy.abuseAlerts();
  const dids = app.db.prepare("SELECT role, did FROM users WHERE did IS NOT NULL").all();
  const credentials = app.db.prepare(`SELECT credential_id, drug_name, schedule_class, status FROM prescriptions ORDER BY created_at DESC LIMIT 10`).all();
  const blobs = app.vault.list().slice(-10).map((b) => ({
    ...b, preview: app.vault.raw(b.cid)?.subarray(0, 48).toString("hex") ?? "",
  }));
  const tier3 = TABLES.map((t) => ({ ...t, rows: (app.db.prepare(`SELECT COUNT(*) AS c FROM ${t.name}`).get() as any).c as number }));
  return {
    mode: app.mode, alerts,
    tier1: { network: app.mode === "live" ? "Sethu sandbox" : "Mock (no chain, no cryptography)", schemaId: app.schemaId, dids, credentials },
    tier2: { store: "Local folder data/blobs (IPFS provider not chosen yet)", blobs },
    tier3,
  };
});

export const POST = handle(async (req) => {
  await requireUser("regulator");
  const app = await getApp();
  const b = await body(req);
  if (b.action !== "chain-status") throw new HttpError(400, "Unknown action");
  const rx = app.db.prepare("SELECT credential_id FROM prescriptions WHERE credential_id = ?").get(String(b.credentialId)) as any;
  if (!rx) throw new HttpError(404, "Unknown credential");
  // One real API call, only when the regulator clicks.
  return { credentialId: rx.credential_id, ...(await app.sethu.getStatus(rx.credential_id)) };
});
