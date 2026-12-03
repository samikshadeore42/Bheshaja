"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api, FIELD_LABELS, Screen, useRoleData } from "../ui.tsx";

interface Outcome {
  accepted: boolean; reason: string | null; sessionId?: string; valid: boolean;
  checks: { name: string; passed: boolean }[]; revealed: Record<string, any>; hidden: string[];
}
interface Alert { severity: string; message: string; action: string; item?: string }

const OTC = ["Aspirin 300mg", "Ibuprofen 400mg", "Paracetamol 500mg", "Codeine syrup", "Cetirizine 10mg"];
const DEFAULT_ASK = ["clinicalSafetyFlags", "patientFullName", "patientPhone", "diagnosis"];

export default function PharmacyPage() {
  const { data, needLogin, error, reload, setError } = useRoleData<{ me: { id: string; name: string }; requestable: string[] }>("pharmacy", "/api/pharmacy");
  const [ask, setAsk] = useState<string[]>(DEFAULT_ASK);
  const [req, setReq] = useState<{ nonce: string; expiresAt: number; link: string; qr: string } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [cart, setCart] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [done, setDone] = useState<{ ok: boolean; reason?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [now, setNow] = useState(Date.now());

  // Reset when the logged-in pharmacy changes (A -> B).
  useEffect(() => { setReq(null); setOutcome(null); setCart([]); setDone(null); }, [data?.me.id]);

  async function newRequest() {
    setBusy(true);
    try {
      const r = await api("/api/pharmacy", { action: "request", requested: ask });
      const link = `${window.location.origin}/patient?nonce=${r.nonce}`;
      setReq({ nonce: r.nonce, expiresAt: r.expiresAt, link, qr: await QRCode.toDataURL(link, { margin: 1, width: 220 }) });
      setOutcome(null); setCart([]); setAlerts([]); setDone(null); setError(null);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  // Poll for the patient's presentation until there is an outcome.
  useEffect(() => {
    if (!req || outcome) return;
    const t = setInterval(async () => {
      setNow(Date.now());
      try {
        const r = await api(`/api/pharmacy?nonce=${req.nonce}`);
        if (r.outcome) setOutcome(r.outcome);
      } catch { /* keep polling */ }
    }, 2000);
    return () => clearInterval(t);
  }, [req, outcome]);

  // Live clash check whenever the cart changes.
  useEffect(() => {
    if (!outcome?.sessionId || done?.ok) return;
    api("/api/pharmacy", { action: "cart", sessionId: outcome.sessionId, items: cart }).then((r) => setAlerts(r.alerts)).catch((e) => setError(e.message));
  }, [cart, outcome, done, setError]);

  async function dispense() {
    setBusy(true);
    try {
      const r = await api("/api/pharmacy", { action: "dispense", sessionId: outcome!.sessionId, items: cart });
      setDone(r);
      if (r.alerts) setAlerts(r.alerts);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  async function submitCopied() {
    const presentation = prompt("Paste a presentation that was made for another pharmacy:");
    if (!presentation || !req) return;
    try {
      await api("/api/pharmacy", { action: "submit-copied", nonce: req.nonce, presentation });
      setOutcome((await api(`/api/pharmacy?nonce=${req.nonce}`)).outcome);
    } catch (e) { setError((e as Error).message); }
  }

  const secsLeft = req ? Math.max(0, Math.round((req.expiresAt - now) / 1000)) : 0;
  const worst = alerts.find((a) => a.severity === "FATAL") ?? alerts[0];

  return (
    <Screen role="pharmacy" title="Pharmacy: verify and dispense" subtitle="Verifier. One-time QR, nine checks, clash check on the cart, single-use dispense."
      needLogin={needLogin} error={error} onLogin={reload} who={data?.me.name}>
      {data && (
        <div className="grid gap-6 lg:grid-cols-5">
          <section className="space-y-4 lg:col-span-2">
            <div className="card space-y-3">
              <h2 className="font-bold">1. Ask the patient</h2>
              <div className="space-y-1">
                {data.requestable.map((f) => (
                  <label key={f} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="accent-teal-700" checked={ask.includes(f)}
                      onChange={() => setAsk((a) => (a.includes(f) ? a.filter((x) => x !== f) : [...a, f]))} />
                    {FIELD_LABELS[f]}
                  </label>
                ))}
              </div>
              <button className="btn-primary w-full" disabled={busy} onClick={newRequest}>New one-time QR</button>
              {req && (
                <div className="space-y-2 text-center">
                  <img src={req.qr} alt="Request QR" className="mx-auto rounded-lg border border-slate-200" />
                  <div className="text-xs text-slate-500">Single use · expires in {Math.floor(secsLeft / 60)}:{String(secsLeft % 60).padStart(2, "0")}</div>
                  <div className="flex gap-2">
                    <input readOnly className="input mono" value={req.link} />
                    <button className="btn-ghost px-2" onClick={() => { navigator.clipboard.writeText(req.link); setCopied("link"); }}>{copied === "link" ? "Copied" : "Copy"}</button>
                  </div>
                  {!outcome && (
                    <>
                      <p className="animate-pulse text-sm text-slate-600">Waiting for the patient…</p>
                      <button className="text-xs text-slate-500 underline" onClick={submitCopied}>Fraud test: submit a copied presentation</button>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>

          <section className="space-y-4 lg:col-span-3">
            {!outcome && <div className="card text-sm text-slate-500">The verification result appears here when the patient shares.</div>}
            {outcome && (
              <div className={`card border-2 ${outcome.accepted ? "border-emerald-400" : "border-red-400"}`}>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold">2. Verification</h2>
                  <span className={`badge text-sm ${outcome.accepted ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                    {outcome.accepted ? "VERIFIED" : "REJECTED"}
                  </span>
                </div>
                {!outcome.accepted && (
                  <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                    {outcome.reason?.includes("revocation_status") ? <><b>This prescription was already dispensed or cancelled.</b> The attempt was reported to the regulator.</>
                      : outcome.reason?.includes("holder_binding") ? <><b>Presentation was made for another pharmacy or code</b> (copied QR). Ask the patient to share again.</>
                      : outcome.reason === "SAFETY_FLAGS_NOT_SHARED" ? <><b>Safety flags not shared.</b> Cannot run the clash check, so we will not dispense.</>
                      : <>Reason: {outcome.reason}</>}
                  </p>
                )}
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {outcome.checks.map((c) => (
                    <div key={c.name} className={`rounded-lg px-2 py-1.5 text-xs font-medium ${c.passed ? "bg-emerald-50 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                      {c.passed ? "✓" : "✗"} {c.name}
                    </div>
                  ))}
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <div className="label">Revealed to us</div>
                    <dl className="space-y-0.5 text-sm">
                      {Object.entries(outcome.revealed).map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-2"><dt className="text-slate-500">{FIELD_LABELS[k] ?? k}</dt><dd className="truncate font-medium">{String(v)}</dd></div>
                      ))}
                    </dl>
                  </div>
                  <div>
                    <div className="label">Hidden by the patient</div>
                    <ul className="space-y-0.5 text-sm">
                      {outcome.hidden.map((f) => <li key={f} className="text-slate-500">🔒 {FIELD_LABELS[f]}</li>)}
                      {outcome.hidden.length === 0 && <li className="text-slate-400">nothing</li>}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {outcome?.accepted && (
              <div className="card space-y-3">
                <h2 className="font-bold">3. Cart and dispense</h2>
                <div className="rounded-lg bg-slate-50 p-3 text-sm">
                  <b>{outcome.revealed.drugName}</b> × {outcome.revealed.quantity} <span className="text-slate-500">(prescribed)</span>
                  {cart.map((c) => (
                    <div key={c} className="flex items-center justify-between">
                      <span>{c} <span className="text-slate-500">(over the counter)</span></span>
                      {!done?.ok && <button className="text-xs text-red-600 underline" onClick={() => setCart(cart.filter((x) => x !== c))}>remove</button>}
                    </div>
                  ))}
                </div>
                {!done?.ok && (
                  <div className="flex flex-wrap gap-2">
                    {OTC.filter((o) => !cart.includes(o)).map((o) => <button key={o} className="btn-ghost px-2 py-1 text-xs" onClick={() => setCart([...cart, o])}>+ {o}</button>)}
                    <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) setCart([...cart, custom.trim()]); setCustom(""); }}>
                      <input className="input py-1 text-xs" placeholder="Other item" value={custom} onChange={(e) => setCustom(e.target.value)} />
                    </form>
                  </div>
                )}
                {worst && !done?.ok && (
                  <div className="rounded-lg border-2 border-red-500 bg-red-50 p-3 text-sm text-red-900">
                    <div className="text-base font-extrabold">{worst.severity}: {worst.message}</div>
                    {alerts.map((a, i) => <div key={i} className="mt-1">→ {a.action}</div>)}
                    <div className="mt-1 text-xs">Remove the clashing item to continue. (Demo rules, not clinical advice.)</div>
                  </div>
                )}
                {done?.ok ? (
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
                    <b>Dispensed.</b> The credential is now revoked on Sethu, so this prescription cannot be used again anywhere.
                  </div>
                ) : (
                  <>
                    {done && !done.ok && done.reason !== "SAFETY_CLASH" && <p className="text-sm text-red-700">Could not dispense: {done.reason}</p>}
                    <button className="btn-primary w-full" disabled={busy || alerts.length > 0} onClick={dispense}>
                      {busy ? "Locking and revoking…" : "Dispense (locks and revokes)"}
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </Screen>
  );
}
