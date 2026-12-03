// Logins and small helpers for route handlers. One cookie per role, so the
// presenter can switch screens without logging out each time.
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getApp, type Role } from "./app.ts";
import { SethuError } from "../sethu/index.ts";

const SESSION_MS = 12 * 3600_000;
export const cookieName = (role: Role) => `rx_${role}`;

export interface User { id: string; role: Role; display_name: string; did: string | null }

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function createLogin(userId: string, role: Role) {
  const { db } = await getApp();
  const token = randomBytes(32).toString("hex");
  db.prepare("INSERT INTO auth_sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(token, userId, Date.now() + SESSION_MS);
  (await cookies()).set(cookieName(role), token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_MS / 1000 });
}

export async function logout(role: Role) {
  const { db } = await getApp();
  const jar = await cookies();
  const t = jar.get(cookieName(role))?.value;
  if (t) db.prepare("DELETE FROM auth_sessions WHERE token = ?").run(t);
  jar.delete(cookieName(role));
}

export async function currentUser(role: Role): Promise<User | null> {
  const { db } = await getApp();
  const t = (await cookies()).get(cookieName(role))?.value;
  if (!t) return null;
  const u = db.prepare(`SELECT u.id, u.role, u.display_name, u.did FROM auth_sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > ? AND u.role = ?`).get(t, Date.now(), role) as User | undefined;
  return u ?? null;
}

export async function requireUser(role: Role): Promise<User> {
  const u = await currentUser(role);
  if (!u) throw new HttpError(401, `Log in as ${role} first`);
  return u;
}

/** Wrap a handler: JSON in, JSON out, errors become { error } without leaking secrets. */
export function handle(fn: (req: Request) => Promise<unknown>) {
  return async (req: Request) => {
    try {
      return Response.json(await fn(req));
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof SethuError) return Response.json({ error: `Sethu: ${e.message}`, code: e.code }, { status: 502 });
      console.error("[rxshield]", (e as Error).message);
      return Response.json({ error: (e as Error).message }, { status: 500 });
    }
  };
}

export async function body<T = any>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { throw new HttpError(400, "Expected a JSON body"); }
}
