export type SubjectType = "Human" | "Organization" | "NonHuman";
export type DidRole = "issuer" | "holder" | "verifier";

export interface DidRecord { did: string; label?: string }

export interface IssueInput {
  issuerDid: string;
  schemaId: string;
  holderDid: string;
  claims: Record<string, unknown>;
  validUntil?: string;
}

export interface IssuedCredential { credentialId: string; format: string; credential: string }

export interface PresentInput {
  credentialId: string;
  holderDid: string;
  disclose: string[];
  nonce: string;
  audience: string;
}

export interface VerifyResult {
  valid: boolean;
  claims: Record<string, unknown>;
  failedChecks: string[];
  raw: unknown;
}

export interface CredentialStatus { revoked: boolean; suspended: boolean }

/** The nine checks Sethu reports, in the order listed in the team guide. */
export const SETHU_CHECKS = [
  "format", "signature", "issuer_did_active", "issuer_approved", "schema_match",
  "validity_period", "revocation_status", "suspension_status", "holder_binding",
] as const;

export interface SethuAdapter {
  readonly mode: "mock" | "live";
  listDids(): Promise<DidRecord[]>;
  createDid(input: { subjectType: SubjectType; label: string; role: DidRole }): Promise<DidRecord>;
  getSchemaStatus(schemaId: string): Promise<string | null>;
  registerSchema(body: Record<string, unknown>): Promise<void>;
  getIssuerStatus(issuerDid: string, schemaId: string): Promise<string | null>;
  requestIssuer(issuerDid: string, schemaId: string): Promise<void>;
  issueCredential(input: IssueInput): Promise<IssuedCredential>;
  present(input: PresentInput): Promise<{ presentation: string }>;
  verify(input: { credential: string; nonce: string; audience: string }): Promise<VerifyResult>;
  getStatus(credentialId: string): Promise<CredentialStatus>;
  revoke(credentialId: string): Promise<void>;
}

export class SethuError extends Error {
  status: number;
  code: string;
  detail?: unknown;
  constructor(status: number, code: string, message: string, detail?: unknown) {
    super(`${status} ${code}: ${message}`);
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}
