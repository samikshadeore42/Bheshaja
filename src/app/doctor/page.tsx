"use client";
import { useState } from "react";
import { api, Screen, StatusBadge, useRoleData } from "../ui.tsx";

interface DoctorData {
  me: { name: string; did: string }; schemaId: string; mode: string;
  patients: { id: string; display_name: string }[];
  prescriptions: { prescription_ref: string; credential_id: string; drug_name: string; schedule_class: string; status: string; created_at: string; patient: string }[];
}

// The demo story, as made-up test data.
const DEMO = {
  drugName: "Alprazolam 0.5mg", dosage: "1 tablet at night", quantity: "10", scheduleClass: "H1",
  clinicalSafetyFlags: "Anticoagulant:Warfarin", diagnosis: "Anxiety (test data)",
  patientPhone: "0000000000", doctorPrivateNotes: "Review in 2 weeks (test note)",
};

const FLAG_PRESETS = ["Anticoagulant:Warfarin", "Allergy:Penicillin", "SSRI:Sertraline", "none"];

export default function DoctorPage() {
  const { data, needLogin, error, reload, setError } = useRoleData<DoctorData>("doctor", "/api/doctor");
  const [form, setForm] = useState(DEMO);
  const [patientUserId, setPatient] = useState("patient-arjun");
  const [busy, setBusy] = useState<string | null>(null);
  const [last, setLast] = useState<any>(null);
  const set = (k: keyof typeof DEMO) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  async function issue(e: React.FormEvent) {
    e.preventDefault();
    setBusy("issue");
    try {
      setLast(await api("/api/doctor", { action: "issue", patientUserId, ...form, quantity: Number(form.quantity) }));
      setError(null);
      reload();
    } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }

  async function cancel(ref: string) {
    if (!confirm(`Emergency cancel ${ref}? This revokes the credential permanently.`)) return;
    setBusy(ref);
    try {
      const r = await api("/api/doctor", { action: "cancel", prescriptionRef: ref });
      if (!r.ok) setError(`Could not cancel: ${r.reason}`); else setError(null);
      reload();
    } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }

  const field = (k: keyof typeof DEMO, label: string, hint?: string) => (
    <div>
      <span className="label">{label}</span>
      <input className="input" value={form[k]} onChange={set(k)} />
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );

  return (
    <Screen role="doctor" title="Doctor: issue a prescription" subtitle="Issuer. Signs a prescription credential to the patient's DID; can cancel it in an emergency."
      needLogin={needLogin} error={error} onLogin={reload} who={data?.me.name}>
      {data && (
        <div className="grid gap-6 lg:grid-cols-5">
          <form onSubmit={issue} className="card space-y-4 lg:col-span-3">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="label">Patient</span>
                <select className="input" value={patientUserId} onChange={(e) => setPatient(e.target.value)}>
                  {data.patients.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
                </select>
              </div>
              {field("drugName", "Drug")}
              {field("dosage", "Dosage")}
              {field("quantity", "Quantity")}
              <div>
                <span className="label">Schedule</span>
                <select className="input" value={form.scheduleClass} onChange={set("scheduleClass")}>
                  {["H", "H1", "X", "OTC"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <span className="label">Clinical safety flags</span>
                <select className="input" value={form.clinicalSafetyFlags} onChange={set("clinicalSafetyFlags")}>
                  {FLAG_PRESETS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="rounded-lg border border-violet-200 bg-violet-50 p-4">
              <p className="mb-3 text-xs font-semibold text-violet-800">Sensitive: the patient can hide these from the pharmacy (selective disclosure)</p>
              <div className="grid gap-4 sm:grid-cols-3">
                {field("diagnosis", "Diagnosis")}
                {field("patientPhone", "Phone")}
                {field("doctorPrivateNotes", "Private notes")}
              </div>
            </div>
            <p className="text-xs text-slate-500">Test data only: never enter real patient details.</p>
            <button className="btn-primary" disabled={busy !== null}>{busy === "issue" ? "Signing…" : "Sign and issue credential"}</button>
            {last && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm">
                <b>Issued {last.prescriptionRef}</b> ({last.format})
                <div className="mono mt-1 text-slate-600">credential {last.credentialId}</div>
                <div className="mono text-slate-600">encrypted PDF {last.encryptedPdfCid}</div>
              </div>
            )}
          </form>

          <div className="space-y-4 lg:col-span-2">
            <div className="card text-sm">
              <div className="label">Issuer DID</div>
              <div className="mono">{data.me.did}</div>
              <div className="label mt-3">Schema</div>
              <div className="mono">{data.schemaId}</div>
            </div>
            <div className="card">
              <h2 className="mb-3 font-bold">Issued prescriptions</h2>
              {data.prescriptions.length === 0 && <p className="text-sm text-slate-500">None yet.</p>}
              <ul className="space-y-3">
                {data.prescriptions.map((p) => (
                  <li key={p.prescription_ref} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <b>{p.prescription_ref}</b>
                      <StatusBadge status={p.status} />
                    </div>
                    <div className="text-slate-600">{p.drug_name} · {p.schedule_class} · {p.patient}</div>
                    {p.status === "active" && (
                      <button className="btn-danger mt-2 px-3 py-1" disabled={busy !== null} onClick={() => cancel(p.prescription_ref)}>
                        {busy === p.prescription_ref ? "Revoking…" : "Emergency cancel"}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </Screen>
  );
}
