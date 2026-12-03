// The team guide describes these responses in words but does not show their exact
// JSON. Confirm with `npm run sethu:smoke` (saves raw replies) or openapi.yaml.
// Rule: fail closed. Only an explicit `valid: true` counts as valid.
import type { CredentialStatus, VerifyResult } from "./types.ts";

type Obj = Record<string, any>;

export function normalizeVerify(raw: unknown): VerifyResult {
  const r = (raw ?? {}) as Obj;
  const claims = r.claims ?? r.revealed_claims ?? r.disclosed_claims ?? {};
  return { valid: r.valid === true, claims, failedChecks: failedChecks(r.checks), raw };
}

function passed(v: any): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "string") return ["pass", "passed", "ok"].includes(v.toLowerCase());
  const inner = v?.passed ?? v?.ok ?? v?.valid ?? v?.status ?? v?.result;
  return inner === undefined ? false : passed(inner);
}

function failedChecks(checks: any): string[] {
  if (Array.isArray(checks)) {
    return checks.filter((c) => !passed(c)).map((c) => String(c.name ?? c.check ?? c.id ?? "unknown"));
  }
  if (checks && typeof checks === "object") {
    return Object.entries(checks).filter(([, v]) => !passed(v)).map(([k]) => k);
  }
  return [];
}

export function normalizeStatus(raw: unknown): CredentialStatus {
  const r = (raw ?? {}) as Obj;
  if (typeof r.revoked !== "boolean" || typeof r.suspended !== "boolean") {
    throw new Error(`Unrecognised status reply, update normalize.ts: ${JSON.stringify(raw)}`);
  }
  return { revoked: r.revoked, suspended: r.suspended };
}
