// Tier 2: the prescription PDF, encrypted with AES-256-GCM before it leaves our
// server. Only ciphertext is stored; the key stays in our database (Tier 3).
// IPFS provider not chosen yet, so blobs go to a local folder. The id is a
// content hash ("local-sha256-..."), so swapping in IPFS later only changes put/get.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const IV_LEN = 12;
const TAG_LEN = 16;

/** iv | tag | ciphertext */
export function encrypt(plain: Buffer, key: Buffer): Buffer {
  const iv = randomBytes(IV_LEN);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}

export function decrypt(blob: Buffer, key: Buffer): Buffer {
  const d = createDecipheriv("aes-256-gcm", key, blob.subarray(0, IV_LEN));
  d.setAuthTag(blob.subarray(IV_LEN, IV_LEN + TAG_LEN));
  return Buffer.concat([d.update(blob.subarray(IV_LEN + TAG_LEN)), d.final()]);
}

export function createLocalVault(dir: string) {
  mkdirSync(dir, { recursive: true });
  const path = (cid: string) => {
    if (!/^local-sha256-[0-9a-f]{64}$/.test(cid)) throw new Error("bad cid");
    return join(dir, cid);
  };
  return {
    kind: "local" as const,
    /** Encrypts and stores. Returns the content id and the key (keep the key in the DB). */
    put(plain: Buffer) {
      const key = randomBytes(32);
      const blob = encrypt(plain, key);
      const cid = "local-sha256-" + createHash("sha256").update(blob).digest("hex");
      writeFileSync(path(cid), blob);
      return { cid, key };
    },
    get(cid: string, key: Buffer) { return decrypt(readFileSync(path(cid)), key); },
    raw(cid: string) { return existsSync(path(cid)) ? readFileSync(path(cid)) : null; },
    list() {
      return readdirSync(dir).filter((f) => f.startsWith("local-sha256-")).map((cid) => ({ cid, bytes: statSync(join(dir, cid)).size }));
    },
  };
}

export type Vault = ReturnType<typeof createLocalVault>;

/** A one-page text PDF, built by hand so we need no PDF library. */
export function simplePdf(title: string, lines: string[]): Buffer {
  const esc = (t: string) => t.replace(/[^\x20-\x7e]/g, "?").replace(/([\\()])/g, "\\$1");
  const text = [`BT /F1 16 Tf 50 790 Td (${esc(title)}) Tj ET`,
    ...lines.map((l, i) => `BT /F1 11 Tf 50 ${760 - i * 18} Td (${esc(l)}) Tj ET`)].join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(Buffer.byteLength(out)); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
