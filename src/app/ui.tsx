"use client";
// Shared client pieces: fetch helper, per-role login gate, small UI bits.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type Role = "doctor" | "patient" | "pharmacy" | "regulator";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T = any>(path: string, payload?: unknown): Promise<T> {
  const res = await fetch(path, payload === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? res.statusText);
  return data as T;
}

/** Load a role's data; on 401 show a login form for that role instead. */
export function useRoleData<T>(role: Role, path: string) {
  const [data, setData] = useState<T | null>(null);
  const [needLogin, setNeedLogin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setData(await api<T>(path));
      setNeedLogin(false);
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setNeedLogin(true);
      else setError((e as Error).message);
    }
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { data, needLogin, error, reload, setError };
}

export function LoginGate({ role, onDone }: { role: Role; onDone: () => void }) {
  const [users, setUsers] = useState<{ id: string; role: Role; name: string }[]>([]);
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api("/api/auth").then((d) => {
      const mine = d.users.filter((u: any) => u.role === role);
      setUsers(mine);
      setUserId(mine[0]?.id ?? "");
    }).catch((e) => setErr(e.message));
  }, [role]);
  async function login(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/api/auth", { action: "login", userId, password });
      window.dispatchEvent(new Event("rx-auth"));
      onDone();
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <form onSubmit={login} className="card mx-auto mt-10 max-w-sm space-y-4">
      <h2 className="text-lg font-bold capitalize">Log in as {role}</h2>
      <div>
        <span className="label">Account (test data)</span>
        <select className="input" value={userId} onChange={(e) => setUserId(e.target.value)}>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </div>
      <div>
        <span className="label">Password</span>
        <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        <p className="mt-1 text-xs text-slate-500">Demo password: DEMO_PASSWORD in .env (default <code>rxshield-demo</code>).</p>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button className="btn-primary w-full">Log in</button>
    </form>
  );
}

export function Screen({ role, title, subtitle, needLogin, error, onLogin, children, who }: {
  role: Role; title: string; subtitle: string; needLogin: boolean; error: string | null;
  onLogin: () => void; children: ReactNode; who?: string;
}) {
  async function logout() {
    await api("/api/auth", { action: "logout", role });
    window.dispatchEvent(new Event("rx-auth"));
    onLogin();
  }
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-sm text-slate-600">{subtitle}</p>
        </div>
        {who && !needLogin && (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-600">Logged in as <b>{who}</b></span>
            <button className="btn-ghost px-2 py-1" onClick={logout}>Switch account</button>
          </div>
        )}
      </div>
      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {needLogin ? <LoginGate role={role} onDone={onLogin} /> : children}
    </main>
  );
}

const NAV: { href: string; label: string; role: Role }[] = [
  { href: "/doctor", label: "1 · Doctor", role: "doctor" },
  { href: "/patient", label: "2 · Patient wallet", role: "patient" },
  { href: "/pharmacy", label: "3 · Pharmacy", role: "pharmacy" },
  { href: "/regulator", label: "4 · Regulator", role: "regulator" },
];

export function Nav() {
  const path = usePathname();
  const [auth, setAuth] = useState<{ mode: string; loggedIn: Record<string, string> } | null>(null);
  useEffect(() => {
    const load = () => api("/api/auth").then(setAuth).catch(() => {});
    load();
    window.addEventListener("rx-auth", load);
    return () => window.removeEventListener("rx-auth", load);
  }, []);
  return (
    <header className="border-b border-slate-200 bg-white">
      {auth?.mode === "mock" && (
        <div className="bg-amber-100 px-4 py-1 text-center text-xs font-medium text-amber-900">
          MOCK MODE: offline stand-in for Sethu, no real cryptography. Test data only.
        </div>
      )}
      {auth?.mode === "live" && (
        <div className="bg-teal-50 px-4 py-1 text-center text-xs font-medium text-teal-900">
          LIVE: Sethu sandbox. Test data only, never real patients.
        </div>
      )}
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-3">
        <Link href="/" className="mr-4 text-lg font-extrabold text-teal-800">Rx<span className="text-slate-900">Shield</span></Link>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${path.startsWith(n.href) ? "bg-teal-700 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
            {n.label}
            {auth?.loggedIn[n.role] && <span className={`ml-1.5 inline-block h-2 w-2 rounded-full ${path.startsWith(n.href) ? "bg-white" : "bg-teal-600"}`} title={auth.loggedIn[n.role]} />}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export const FIELD_LABELS: Record<string, string> = {
  prescriptionRef: "Prescription ref", drugName: "Drug", dosage: "Dosage", quantity: "Quantity",
  scheduleClass: "Schedule", doctorLicenseTier: "Doctor licence tier", encryptedPdfCid: "Encrypted PDF id",
  clinicalSafetyFlags: "Safety flags", patientFullName: "Patient name", patientPhone: "Phone",
  diagnosis: "Diagnosis", doctorPrivateNotes: "Doctor's private notes",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = status === "active" ? "bg-emerald-100 text-emerald-800" : status === "dispensed" ? "bg-slate-200 text-slate-700" : "bg-red-100 text-red-800";
  const text = status === "active" ? "Active" : status === "dispensed" ? "Dispensed (revoked)" : "Cancelled by doctor (revoked)";
  return <span className={`badge ${cls}`}>{text}</span>;
}
