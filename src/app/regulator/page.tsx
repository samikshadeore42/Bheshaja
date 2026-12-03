"use client";
import { useEffect, useState } from "react";
import { api, Screen, useRoleData } from "../ui.tsx";

interface RegData {
  mode: string;
  alerts: { at: string; pharmacy: string; drugName: string; scheduleClass: string; reason: string }[];
  tier1: { network: string; schemaId: string; dids: { role: string; did: string }[]; credentials: { credential_id: string; drug_name: string; schedule_class: string; status: string }[] };
  tier2: { store: string; blobs: { cid: string; bytes: number; preview: string }[] };
  tier3: { name: string; holdsPersonalData: boolean; what: string; rows: number }[];
}

const REASON: Record<string, string> = {
  ALREADY_DISPENSED: "Reuse after dispensing",
  CANCELLED_BY_DOCTOR: "Use after doctor's cancel",
  REVOKED: "Revoked credential",
};

export default function RegulatorPage() {
  const { data, needLogin, error, reload } = useRoleData<RegData>("regulator", "/api/regulator");
  const [chain, setChain] = useState<Record<string, string>>({});

  useEffect(() => {
    if (needLogin) return;
    const t = setInterval(reload, 3000); // live feed
    return () => clearInterval(t);
  }, [needLogin, reload]);

  async function readChain(id: string) {
    setChain((c) => ({ ...c, [id]: "reading…" }));
    try {
      const r = await api("/api/regulator", { action: "chain-status", credentialId: id });
      setChain((c) => ({ ...c, [id]: r.revoked ? "revoked" : r.suspended ? "suspended" : "valid" }));
    } catch (e) { setChain((c) => ({ ...c, [id]: (e as Error).message })); }
  }

  return (
    <Screen role="regulator" title="Regulator" subtitle="Blocked reuse attempts, live. No patient names, phones or diagnoses are ever sent here."
      needLogin={needLogin} error={error} onLogin={reload} who="Drug Regulator (demo)">
      {data && (
        <div className="space-y-6">
          <div className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">Abuse feed</h2>
              <span className="badge bg-red-100 text-red-800">{data.alerts.length} blocked</span>
            </div>
            {data.alerts.length === 0 && <p className="text-sm text-slate-500">No blocked attempts yet.</p>}
            <table className="w-full text-left text-sm">
              {data.alerts.length > 0 && (
                <thead className="text-xs uppercase text-slate-500"><tr><th className="py-1">Time</th><th>Pharmacy</th><th>Drug</th><th>Schedule</th><th>What happened</th></tr></thead>
              )}
              <tbody>
                {data.alerts.map((a, i) => (
                  <tr key={i} className={`border-t border-slate-100 ${i === 0 ? "bg-red-50" : ""}`}>
                    <td className="py-1.5">{new Date(a.at).toLocaleTimeString()}</td>
                    <td>{a.pharmacy}</td>
                    <td>{a.drugName}</td>
                    <td><span className={`badge ${["H1", "X"].includes(a.scheduleClass) ? "bg-red-100 text-red-800" : "bg-slate-100"}`}>{a.scheduleClass}</span></td>
                    <td>{REASON[a.reason] ?? a.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-500">Columns stored for each alert: time, pharmacy, drug, schedule, reason. There is no patient column.</p>
          </div>

          <h2 className="text-lg font-bold">Where the data lives: 3-tier storage</h2>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="card space-y-2 text-sm">
              <div className="badge bg-indigo-100 text-indigo-800">Tier 1 · Chain</div>
              <p className="text-slate-600">{data.tier1.network}. Public facts only: DIDs, the schema, issuer approval and revocation status. No personal data.</p>
              <div className="label">Schema</div><div className="mono">{data.tier1.schemaId}</div>
              <div className="label">DIDs</div>
              {data.tier1.dids.map((d) => <div key={d.did} className="mono"><b>{d.role}</b> {d.did}</div>)}
              <div className="label">Credential status (read from chain on click)</div>
              {data.tier1.credentials.map((c) => (
                <div key={c.credential_id} className="flex items-center justify-between gap-2">
                  <span className="mono truncate" title={c.credential_id}>{c.credential_id.slice(0, 22)}…</span>
                  {chain[c.credential_id]
                    ? <span className={`badge ${chain[c.credential_id] === "revoked" ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`}>{chain[c.credential_id]}</span>
                    : <button className="text-xs text-teal-700 underline" onClick={() => readChain(c.credential_id)}>read</button>}
                </div>
              ))}
            </div>
            <div className="card space-y-2 text-sm">
              <div className="badge bg-violet-100 text-violet-800">Tier 2 · Encrypted files</div>
              <p className="text-slate-600">{data.tier2.store}. AES-256-GCM ciphertext only; the credential carries just the content id.</p>
              {data.tier2.blobs.length === 0 && <p className="text-slate-400">No files yet.</p>}
              {data.tier2.blobs.map((b) => (
                <div key={b.cid} className="rounded border border-slate-100 p-2">
                  <div className="mono font-semibold">{b.cid.slice(0, 30)}…</div>
                  <div className="mono text-slate-400">{b.preview}…</div>
                  <div className="text-xs text-slate-500">{b.bytes} bytes, unreadable without the key</div>
                </div>
              ))}
            </div>
            <div className="card space-y-2 text-sm">
              <div className="badge bg-amber-100 text-amber-800">Tier 3 · Our database</div>
              <p className="text-slate-600">SQLite on our server. Personal data stays here, never on chain. Row counts only.</p>
              <table className="w-full text-xs">
                <tbody>
                  {data.tier3.map((t) => (
                    <tr key={t.name} className="border-t border-slate-100" title={t.what}>
                      <td className="py-1 font-mono">{t.name}</td>
                      <td>{t.holdsPersonalData ? <span className="badge bg-amber-100 text-amber-800">personal</span> : <span className="badge bg-slate-100 text-slate-600">no PII</span>}</td>
                      <td className="text-right">{t.rows}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </Screen>
  );
}
