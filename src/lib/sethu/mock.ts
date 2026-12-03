// Offline stand-in for Sethu so the app can be built before approvals arrive.
// It imitates behaviour only; it does no real cryptography. Say so in demos.
import { randomUUID } from "node:crypto";
import { SethuError, type DidRecord, type SethuAdapter } from "./types.ts";

export function createMockSethu(): SethuAdapter {
  const dids: DidRecord[] = [];
  const schemas = new Map<string, any>();
  const issuers = new Set<string>();
  const creds = new Map<string, { holderDid: string; claims: Record<string, unknown>; disclosable: string[]; revoked: boolean }>();
  const presentations = new Map<string, { credentialId: string; nonce: string; audience: string; claims: Record<string, unknown> }>();
  const need = (id: string) => {
    const c = creds.get(id);
    if (!c) throw new SethuError(404, "NOT_FOUND", "no such credential");
    return c;
  };

  return {
    mode: "mock",
    async listDids() { return dids; },
    async createDid({ label }) {
      const d = { did: `did:sethu:mock-${randomUUID().slice(0, 8)}`, label };
      dids.push(d);
      return d;
    },
    async getSchemaStatus(id) { return schemas.has(id) ? "active" : null; },
    async registerSchema(body) { schemas.set(String(body.schema_id), body); },
    async getIssuerStatus(did, s) { return issuers.has(`${did}|${s}`) ? "Approved" : null; },
    async requestIssuer(did, s) { issuers.add(`${did}|${s}`); },
    async issueCredential(i) {
      const schema = schemas.get(i.schemaId);
      if (!schema) throw new SethuError(409, "SCHEMA_NOT_APPROVED", "schema not registered");
      if (!issuers.has(`${i.issuerDid}|${i.schemaId}`)) throw new SethuError(403, "ISSUER_NOT_APPROVED", "request issuer first");
      const credentialId = `urn:uuid:${randomUUID()}`;
      creds.set(credentialId, { holderDid: i.holderDid, claims: i.claims, disclosable: schema.disclosable, revoked: false });
      return { credentialId, format: "mock+sd-jwt", credential: `mock-credential.${credentialId}` };
    },
    async present(i) {
      const c = need(i.credentialId);
      if (c.holderDid !== i.holderDid) throw new SethuError(404, "NOT_FOUND", "not this holder's credential");
      const claims = Object.fromEntries(
        Object.entries(c.claims).filter(([k]) => !c.disclosable.includes(k) || i.disclose.includes(k)),
      );
      const presentation = `mock-presentation.${randomUUID()}`;
      presentations.set(presentation, { credentialId: i.credentialId, nonce: i.nonce, audience: i.audience, claims });
      return { presentation };
    },
    async verify({ credential, nonce, audience }) {
      const p = presentations.get(credential);
      if (!p) return { valid: false, claims: {}, failedChecks: ["format"], raw: null };
      const failedChecks: string[] = [];
      if (need(p.credentialId).revoked) failedChecks.push("revocation_status");
      if (p.nonce !== nonce || p.audience !== audience) failedChecks.push("holder_binding");
      return { valid: failedChecks.length === 0, claims: p.claims, failedChecks, raw: null };
    },
    async getStatus(id) { return { revoked: need(id).revoked, suspended: false }; },
    async revoke(id) {
      const c = need(id);
      if (c.revoked) throw new SethuError(422, "CHAIN_REJECTED", "already revoked");
      c.revoked = true;
    },
  };
}
