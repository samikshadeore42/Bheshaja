// The patient can open their own encrypted prescription PDF (decrypted here).
import { getApp } from "@/lib/server/app.ts";
import { HttpError, requireUser } from "@/lib/server/http.ts";

export async function GET(req: Request) {
  try {
    const me = await requireUser("patient");
    const app = await getApp();
    const ref = new URL(req.url).searchParams.get("ref") ?? "";
    const k = app.db.prepare(`SELECT k.cid, k.key_b64 FROM pdf_keys k JOIN prescriptions p ON p.prescription_ref = k.prescription_ref
      WHERE k.prescription_ref = ? AND p.patient_user_id = ?`).get(ref, me.id) as any;
    if (!k) throw new HttpError(404, "Not found");
    const pdf = app.vault.get(k.cid, Buffer.from(k.key_b64, "base64"));
    return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
  } catch (e) {
    return new Response((e as Error).message, { status: e instanceof HttpError ? e.status : 500 });
  }
}
