// Tier 3 storage: our own SQLite database (node:sqlite, no native build).
// Personal data lives here and in the holder's credential, never on chain.
import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('doctor','patient','pharmacy','regulator')),
  display_name  TEXT NOT NULL,
  password_hash TEXT,            -- scrypt, for pharmacy / doctor / regulator logins
  did           TEXT,            -- Sethu DID mapped to this user
  created_at    TEXT NOT NULL
);

-- Which credential belongs to which prescription, and why it ended.
-- Lets the abuse log say "already dispensed" vs "doctor cancelled".
CREATE TABLE IF NOT EXISTS prescriptions (
  prescription_ref TEXT PRIMARY KEY,
  credential_id    TEXT NOT NULL UNIQUE,
  doctor_user_id   TEXT,
  patient_user_id  TEXT,
  drug_name        TEXT NOT NULL,
  schedule_class   TEXT NOT NULL,
  pdf_cid          TEXT,
  status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','dispensed','cancelled')),
  status_at        TEXT,
  created_at       TEXT NOT NULL
);

-- Patient wallet: the signed credential string, held for the patient.
CREATE TABLE IF NOT EXISTS wallet_credentials (
  credential_id   TEXT PRIMARY KEY,
  holder_user_id  TEXT NOT NULL,
  prescription_ref TEXT NOT NULL,
  format          TEXT NOT NULL,
  credential      TEXT NOT NULL,
  claims_json     TEXT NOT NULL,   -- full claims, shown only to the holder
  issued_at       TEXT NOT NULL
);

-- Single-use, 10-minute nonces created by a logged-in pharmacy.
CREATE TABLE IF NOT EXISTS nonces (
  nonce          TEXT PRIMARY KEY,
  audience       TEXT NOT NULL,
  pharmacy_id    TEXT NOT NULL,
  requested_json TEXT NOT NULL,
  created_at     INTEGER NOT NULL,
  expires_at     INTEGER NOT NULL,
  used_at        INTEGER,
  outcome_json   TEXT             -- verify outcome, read back only by the pharmacy that asked
);

-- A verified scan. The session id is random and separate from the nonce
-- (the nonce is visible in the QR, the session id never leaves the pharmacy).
CREATE TABLE IF NOT EXISTS sessions (
  session_id  TEXT PRIMARY KEY,
  nonce       TEXT NOT NULL UNIQUE REFERENCES nonces(nonce),
  pharmacy_id TEXT NOT NULL,
  claims_json TEXT NOT NULL,       -- only what the patient chose to reveal
  checks_json TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  closed_at   INTEGER
);

-- What the patient agreed to share, with whom, and what they withheld.
CREATE TABLE IF NOT EXISTS consent_receipts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_user_id TEXT NOT NULL,
  credential_id   TEXT NOT NULL,
  audience        TEXT NOT NULL,
  nonce           TEXT NOT NULL,
  requested_json  TEXT NOT NULL,
  disclosed_json  TEXT NOT NULL,
  over_ask_json   TEXT NOT NULL,
  created_at      TEXT NOT NULL
);

-- Regulator feed. By design there are no patient columns here.
CREATE TABLE IF NOT EXISTS abuse_alerts (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  at             TEXT NOT NULL,
  pharmacy       TEXT NOT NULL,
  drug_name      TEXT NOT NULL,
  schedule_class TEXT NOT NULL,
  reason         TEXT NOT NULL
);

-- Logins. One cookie per role, so a presenter can switch screens without logging out.
CREATE TABLE IF NOT EXISTS auth_sessions (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL
);

-- AES-256-GCM keys for the encrypted prescription PDFs (Tier 2 holds only ciphertext).
CREATE TABLE IF NOT EXISTS pdf_keys (
  prescription_ref TEXT PRIMARY KEY,
  cid              TEXT NOT NULL,
  key_b64          TEXT NOT NULL
);

-- Small key-value store (mock Sethu state).
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);

-- The dispense lock: one row per prescription, ever. The PRIMARY KEY is the
-- lock, so two concurrent dispenses cannot both insert.
CREATE TABLE IF NOT EXISTS dispense_locks (
  prescription_ref TEXT PRIMARY KEY,
  session_id       TEXT,
  pharmacy_id      TEXT,
  state            TEXT NOT NULL CHECK (state IN ('pending','dispensed','cancelled')),
  locked_at        TEXT NOT NULL
);
`;

export function openDb(path = ":memory:"): Db {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  return db;
}

export const nowIso = () => new Date().toISOString();

/** Run fn in a transaction (node:sqlite is synchronous, so this is atomic). */
export function tx<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
