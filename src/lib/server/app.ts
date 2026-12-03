// One app instance per server process: database, Sethu adapter, pharmacy
// service, vault and demo users. Server side only: the API key never leaves here.
import { mkdirSync, existsSync, readFileSync } from "node:fs";
import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import { openDb, nowIso, type Db } from "../db.ts";
import { createSethu, type SethuAdapter } from "../sethu/index.ts";
import { createMockSethu } from "../sethu/mock.ts";
import { createPharmacyService, type PharmacyService } from "../pharmacy.ts";
import { createLocalVault, type Vault } from "../vault.ts";

export type Role = "doctor" | "patient" | "pharmacy" | "regulator";

/** Test data only. These are made-up people and places. */
export const DEMO_USERS: { id: string; role: Role; name: string }[] = [
  { id: "doctor-meera", role: "doctor", name: "Dr Meera (demo)" },
  { id: "patient-arjun", role: "patient", name: "Arjun Demo" },
  { id: "pharmacy-a", role: "pharmacy", name: "Pharmacy A (demo)" },
  { id: "pharmacy-b", role: "pharmacy", name: "Pharmacy B (demo)" },
  { id: "regulator", role: "regulator", name: "Drug Regulator (demo)" },
];

export interface App {
  db: Db;
  sethu: SethuAdapter;
  pharmacy: PharmacyService;
  vault: Vault;
  schemaId: string;
  mode: "mock" | "live";
}

export function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString("hex")}:${scryptSync(pw, salt, 32).toString("hex")}`;
}

export function checkPassword(pw: string, stored: string | null): boolean {
  if (!stored) return false;
  const [, salt, hash] = stored.split(":");
  const got = scryptSync(pw, Buffer.from(salt, "hex"), 32);
  return timingSafeEqual(got, Buffer.from(hash, "hex"));
}

async function init(): Promise<App> {
  const mode = process.env.MOCK_MODE === "false" ? "live" : "mock";
  mkdirSync("data", { recursive: true });
  // Separate databases per mode, so mock credentials never mix with real ones.
  const db = openDb(process.env.RXSHIELD_DB ?? `data/rxshield-${mode}.db`);
  const kv = {
    get: (k: string) => (db.prepare("SELECT v FROM kv WHERE k = ?").get(k) as any)?.v ?? null,
    set: (k: string, v: string) => db.prepare("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(k, v),
  };
  const sethu = mode === "mock"
    ? createMockSethu({ load: () => kv.get("mock_sethu"), save: (j) => kv.set("mock_sethu", j) })
    : createSethu();

  const schemaFile = JSON.parse(readFileSync("schema/prescription.schema.json", "utf8"));
  const schemaId = mode === "mock" ? "rxshield-mock-prescription-v1" : process.env.SETHU_SCHEMA_ID ?? "";
  if (mode === "live" && (!schemaId || schemaId.includes("yourteam"))) throw new Error("Set SETHU_SCHEMA_ID in .env");

  // DIDs: in live mode they come from `npm run sethu:setup` (real quota, created once).
  let issuerDid: string, holderDid: string;
  if (mode === "live") {
    const st = existsSync(".sethu-state.json") ? JSON.parse(readFileSync(".sethu-state.json", "utf8")) : {};
    if (!st.issuerDid || !st.holderDid) throw new Error("Run `npm run sethu:setup` first (no DIDs in .sethu-state.json)");
    ({ issuerDid, holderDid } = st);
  } else {
    const saved = kv.get("mock_dids");
    if (saved) ({ issuerDid, holderDid } = JSON.parse(saved));
    else {
      issuerDid = (await sethu.createDid({ subjectType: "Human", label: "Dr Meera (demo)", role: "issuer" })).did;
      holderDid = (await sethu.createDid({ subjectType: "Human", label: "Arjun Demo", role: "holder" })).did;
      await sethu.registerSchema({ schema_id: schemaId, author_did: issuerDid, ...schemaFile });
      await sethu.requestIssuer(issuerDid, schemaId);
      kv.set("mock_dids", JSON.stringify({ issuerDid, holderDid }));
    }
  }

  const password = process.env.DEMO_PASSWORD || "rxshield-demo";
  const upsert = db.prepare(`INSERT INTO users (id, role, display_name, password_hash, did, created_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET did = excluded.did, display_name = excluded.display_name`);
  for (const u of DEMO_USERS) {
    const did = u.role === "doctor" ? issuerDid : u.role === "patient" ? holderDid : null;
    upsert.run(u.id, u.role, u.name, hashPassword(password), did, nowIso());
  }
  // Keep password in step with .env if it changed.
  if (kv.get("pw_seed") !== password) {
    for (const u of DEMO_USERS) db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), u.id);
    kv.set("pw_seed", password);
  }

  return { db, sethu, pharmacy: createPharmacyService(sethu, db), vault: createLocalVault("data/blobs"), schemaId, mode };
}

const g = globalThis as unknown as { __rxshield?: Promise<App> };
export function getApp(): Promise<App> {
  // Cached on globalThis so Next.js hot reload does not open a second database.
  g.__rxshield ??= init().catch((e) => { g.__rxshield = undefined; throw e; });
  return g.__rxshield;
}
