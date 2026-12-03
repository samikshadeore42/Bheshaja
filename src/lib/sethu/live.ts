// Server-side only. The API key must never reach browser code.
import { normalizeStatus, normalizeVerify } from "./normalize.ts";
import { RateLimiter } from "./rateLimiter.ts";
import { SethuError, type SethuAdapter } from "./types.ts";

interface RequestOptions { body?: unknown; auth?: boolean }

export function createLiveSethu(baseUrl: string, apiKey: string, fetchImpl: typeof fetch = fetch): SethuAdapter {
  const limiter = new RateLimiter();

  async function call(method: string, path: string, opts: RequestOptions = {}, attempt = 0): Promise<any> {
    await limiter.acquire();
    const headers: Record<string, string> = {};
    if (opts.auth !== false) headers.Authorization = `Bearer ${apiKey}`;
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetchImpl(baseUrl.replace(/\/$/, "") + path, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: AbortSignal.timeout(20_000),
    });
    // 429 means "nothing was done", so retrying is safe. We do not blindly retry
    // 502 writes: the chain may already have committed them.
    if (res.status === 429 && attempt < 2) {
      const wait = Number(res.headers.get("retry-after") ?? 5);
      await new Promise((r) => setTimeout(r, wait * 1000));
      return call(method, path, opts, attempt + 1);
    }
    const text = await res.text();
    let data: any = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    if (!res.ok) {
      const e = data.error ?? {};
      throw new SethuError(res.status, e.code ?? "HTTP_ERROR", e.message ?? res.statusText, e.detail);
    }
    return data;
  }

  const orNull = async <T>(p: Promise<T>): Promise<T | null> => {
    try { return await p; } catch (e) {
      if (e instanceof SethuError && e.status === 404) return null;
      throw e;
    }
  };
  const enc = encodeURIComponent;

  return {
    mode: "live",
    async listDids() { return (await call("GET", "/v1/dids")).dids ?? []; },
    async createDid({ subjectType, label, role }) {
      return call("POST", "/v1/dids", { body: { subject_type: subjectType, label, role } });
    },
    async getSchemaStatus(id) {
      return (await orNull(call("GET", `/v1/schemas/${enc(id)}`)))?.status ?? null;
    },
    async registerSchema(body) { await call("POST", "/v1/schemas", { body }); },
    async getIssuerStatus(did, schemaId) {
      return (await orNull(call("GET", `/v1/issuers/${did}/schemas/${enc(schemaId)}`)))?.status ?? null;
    },
    async requestIssuer(issuerDid, schemaId) {
      await call("POST", "/v1/issuers", { body: { issuer_did: issuerDid, schema_id: schemaId } });
    },
    async issueCredential(i) {
      const r = await call("POST", "/v1/credentials", {
        body: { issuer_did: i.issuerDid, schema_id: i.schemaId, holder_did: i.holderDid, claims: i.claims, valid_until: i.validUntil },
      });
      return { credentialId: r.credential_id, format: r.format, credential: r.credential };
    },
    async present(i) {
      const r = await call("POST", "/v1/presentations", {
        body: { credential_id: i.credentialId, holder_did: i.holderDid, disclose: i.disclose, nonce: i.nonce, audience: i.audience },
      });
      return { presentation: r.presentation };
    },
    async verify(input) {
      return normalizeVerify(await call("POST", "/v1/verify", { body: input, auth: false }));
    },
    async getStatus(id) { return normalizeStatus(await call("GET", `/v1/credentials/${enc(id)}/status`)); },
    async revoke(id) { await call("POST", `/v1/credentials/${enc(id)}/revoke`); },
  };
}
