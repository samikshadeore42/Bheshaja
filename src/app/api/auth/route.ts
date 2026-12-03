import { DEMO_USERS, getApp, checkPassword, type Role } from "@/lib/server/app.ts";
import { body, createLogin, currentUser, handle, HttpError, logout } from "@/lib/server/http.ts";

const ROLES: Role[] = ["doctor", "patient", "pharmacy", "regulator"];

export const GET = handle(async () => {
  const { mode } = await getApp();
  const loggedIn: Record<string, string> = {};
  for (const r of ROLES) {
    const u = await currentUser(r);
    if (u) loggedIn[r] = u.display_name;
  }
  return { mode, users: DEMO_USERS, loggedIn };
});

export const POST = handle(async (req) => {
  const b = await body<{ action: string; userId?: string; password?: string; role?: Role }>(req);
  const { db } = await getApp();
  if (b.action === "logout") {
    if (!b.role || !ROLES.includes(b.role)) throw new HttpError(400, "role?");
    await logout(b.role);
    return { ok: true };
  }
  const u = db.prepare("SELECT id, role, password_hash FROM users WHERE id = ?").get(b.userId ?? "") as any;
  if (!u || !checkPassword(String(b.password ?? ""), u.password_hash)) throw new HttpError(401, "Wrong user or password");
  await createLogin(u.id, u.role);
  return { ok: true, role: u.role };
});
