"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, FIELD_LABELS, Screen, StatusBadge, useRoleData } from "../ui.tsx";

interface WalletItem { credential_id: string; prescription_ref: string; format: string; issued_at: string; status: string; claims: Record<string, any> }
interface Req { nonce: string; audience: string; pharmacy: string; requested: string[]; expiresAt: number; used: boolean; expired: boolean }
interface PatientData {
  me: { name: string; did: string }; disclosable: string[]; wallet: WalletItem[]; request: Req | null;
  receipts: { audience: string; disclosed_json: string; over_ask_json: string; created_at: string }[];
}

// Mirrors src/lib/privacy.ts neededFields (kept tiny so no server code ships to the browser).
const needed = (schedule: string) => (["H1", "X"].includes(schedule) ? ["clinicalSafetyFlags", "patientFullName"] : ["clinicalSafetyFlags"]);

/** Accepts a full link (…/patient?nonce=abc) or the bare code. */
function parseCode(s: string) {
  const t = s.trim();
  try { return new URL(t).searchParams.get("nonce") ?? t; } catch { return t; }
}

function PatientInner() {
  const params = useSearchParams();
  const [code, setCode] = useState(params.get("nonce") ?? "");
  const [nonce, setNonce] = useState(params.get("nonce") ?? "");
  const path = nonce ? `/api/patient?nonce=${encodeURIComponent(nonce)}` : "/api/patient";
  const { data, needLogin, error, reload, setError } = useRoleData<PatientData>("patient", path);
  const [credId, setCredId] = useState<string>("");
  const [disclose, setDisclose] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);

  const cred = data?.wallet.find((w) => w.credential_id === credId) ?? data?.wallet[0];
  const req = data?.request;

  // When a request loads, start with everything it asked for switched on, so the
  // over-ask warning is visible and the patient decides what to hide.
  useEffect(() => {
    if (req && data) setDisclose(req.requested.filter((f) => data.disclosable.includes(f)));
    setResult(null);
  }, [req?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const need = useMemo(() => needed(String(cred?.claims.scheduleClass ?? "")), [cred]);
  const overAsk = req ? req.requested.filter((f) => !need.includes(f)) : [];
  const sharingExtra = disclose.filter((f) => !need.includes(f));

  async function share() {
    if (!req || !cred) return;
    setBusy(true);
    try {
      setResult(await api("/api/patient", { action: "present", nonce: req.nonce, credentialId: cred.credential_id, disclose }));
      setError(null);
      reload();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  const toggle = (f: string) => setDisclose((d) => (d.includes(f) ? d.filter((x) => x !== f) : [...d, f]));

  return (
    <Screen role="patient" title="Patient wallet" subtitle="Holder. Your prescription lives here. You decide what each pharmacy sees."
      needLogin={needLogin} error={error} onLogin={reload} who={data?.me.name}>
      {data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-4">
            <h2 className="font-bold">My prescriptions</h2>
            {data.wallet.length === 0 && <div className="card text-sm text-slate-500">No prescriptions yet. Ask the doctor to issue one.</div>}
            {data.wallet.map((w) => (
              <label key={w.credential_id} className={`card block cursor-pointer ${cred?.credential_id === w.credential_id ? "ring-2 ring-teal-600" : ""}`}>
                <input type="radio" className="sr-only" checked={cred?.credential_id === w.credential_id} onChange={() => setCredId(w.credential_id)} />
                <div className="flex items-center justify-between">
                  <b>{w.claims.drugName}</b>
                  <StatusBadge status={w.status} />
                </div>
                <div className="text-sm text-slate-600">{w.prescription_ref} · {w.claims.dosage} · qty {w.claims.quantity} · Schedule {w.claims.scheduleClass}</div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  {["diagnosis", "patientPhone", "clinicalSafetyFlags", "doctorPrivateNotes"].map((k) => (
                    <div key={k}><dt className="text-slate-500">{FIELD_LABELS[k]}</dt><dd className="font-medium">{String(w.claims[k])}</dd></div>
                  ))}
                </dl>
                <a className="mt-3 inline-block text-xs font-semibold text-teal-700 underline" href={`/api/patient/pdf?ref=${encodeURIComponent(w.prescription_ref)}`} target="_blank">
                  Open encrypted PDF (decrypted for you)
                </a>
              </label>
            ))}
          </section>

          <section className="space-y-4">
            <div className="card space-y-3">
              <h2 className="font-bold">Share with a pharmacy</h2>
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setNonce(parseCode(code)); }}>
                <input className="input" placeholder="Paste the pharmacy's link or code" value={code} onChange={(e) => setCode(e.target.value)} />
                <button className="btn-ghost">Open</button>
              </form>

              {req && cred && (
                <>
                  <div className="text-sm">
                    <b>{req.pharmacy}</b> asks for: {req.requested.map((f) => FIELD_LABELS[f] ?? f).join(", ")}
                    {(req.used || req.expired) && <span className="badge ml-2 bg-red-100 text-red-800">{req.used ? "already used" : "expired"}</span>}
                  </div>

                  {overAsk.length > 0 && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                      <b>Over-ask warning.</b> To dispense a Schedule {cred.claims.scheduleClass} drug the pharmacy only needs{" "}
                      {need.map((f) => FIELD_LABELS[f]).join(" and ")}. It also asked for <b>{overAsk.map((f) => FIELD_LABELS[f]).join(", ")}</b>.
                      Data minimisation (DPDP): share only what is needed.
                      <button className="btn-ghost ml-2 mt-2 px-2 py-1 text-xs" onClick={() => setDisclose(need.filter((f) => data.disclosable.includes(f)))}>
                        Share minimum only
                      </button>
                    </div>
                  )}

                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {data.disclosable.map((f) => {
                      const on = disclose.includes(f);
                      return (
                        <label key={f} className="flex cursor-pointer items-center justify-between px-3 py-2 text-sm">
                          <span>
                            {FIELD_LABELS[f]}
                            {need.includes(f) && <span className="badge ml-2 bg-teal-100 text-teal-800">needed</span>}
                            {!req.requested.includes(f) && <span className="ml-2 text-xs text-slate-400">not requested</span>}
                          </span>
                          <span className="flex items-center gap-2">
                            <span className={`text-xs font-semibold ${on ? "text-teal-700" : "text-slate-400"}`}>{on ? "Share" : "Hidden"}</span>
                            <input type="checkbox" className="h-5 w-5 accent-teal-700" checked={on} onChange={() => toggle(f)} />
                          </span>
                        </label>
                      );
                    })}
                    <div className="px-3 py-2 text-xs text-slate-500">
                      Always shared (needed to dispense): drug, dosage, quantity, schedule, prescription ref, doctor licence tier, encrypted PDF id.
                    </div>
                  </div>
                  {sharingExtra.length > 0 && <p className="text-xs text-amber-700">You are sharing more than needed: {sharingExtra.map((f) => FIELD_LABELS[f]).join(", ")}.</p>}
                  {!disclose.includes("clinicalSafetyFlags") && <p className="text-xs text-red-700">Without safety flags the pharmacy cannot run the clash check and will refuse to dispense.</p>}

                  <button className="btn-primary w-full" disabled={busy || req.used || req.expired} onClick={share}>
                    {busy ? "Creating presentation…" : `Share ${disclose.length} private field${disclose.length === 1 ? "" : "s"} with ${req.pharmacy}`}
                  </button>
                </>
              )}

              {result && (
                <div className={`rounded-lg border p-3 text-sm ${result.accepted ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"}`}>
                  {result.accepted ? <b>Delivered and verified by the pharmacy.</b> : <b>The pharmacy rejected it: {result.reason}</b>}
                  <div className="mt-1 text-xs">Revealed: {result.disclosed.length ? result.disclosed.map((f: string) => FIELD_LABELS[f]).join(", ") : "no private fields"}</div>
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer">Presentation (bound to this pharmacy and code)</summary>
                    <div className="mono mt-1 max-h-24 overflow-auto">{result.presentation}</div>
                    <button className="btn-ghost mt-1 px-2 py-1 text-xs" onClick={() => navigator.clipboard.writeText(result.presentation)}>Copy</button>
                  </details>
                </div>
              )}
            </div>

            <div className="card">
              <h2 className="mb-2 font-bold">Consent receipts</h2>
              {data.receipts.length === 0 && <p className="text-sm text-slate-500">Nothing shared yet.</p>}
              <ul className="space-y-1 text-xs">
                {data.receipts.map((r, i) => {
                  const d: string[] = JSON.parse(r.disclosed_json);
                  const o: string[] = JSON.parse(r.over_ask_json);
                  return (
                    <li key={i} className="flex justify-between gap-2 border-b border-slate-100 py-1">
                      <span><b>{r.audience}</b> · shared {d.length ? d.map((f) => FIELD_LABELS[f]).join(", ") : "no private fields"}{o.length > 0 && <span className="text-amber-700"> · over-ask flagged</span>}</span>
                      <span className="text-slate-500">{new Date(r.created_at).toLocaleTimeString()}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        </div>
      )}
    </Screen>
  );
}

export default function PatientPage() {
  return <Suspense><PatientInner /></Suspense>;
}
