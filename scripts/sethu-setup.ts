// Safe to run repeatedly: it reuses DIDs and only creates what is missing.
import { createSethu, type DidRole, type SubjectType } from "../src/lib/sethu/index.ts";
import { loadState, saveState, schemaFile, requireSchemaId } from "./common.ts";

const sethu = createSethu();
if (sethu.mode !== "live") throw new Error("Set MOCK_MODE=false in .env to set up the real sandbox");
const schemaId = requireSchemaId();
const state = loadState();

async function ensureDid(label: string, subjectType: SubjectType, role: DidRole) {
  const found = (await sethu.listDids()).find((d) => d.label === label);
  return (found ?? (await sethu.createDid({ subjectType, label, role }))).did;
}

state.issuerDid ??= await ensureDid("RxShield Demo Doctor", "Human", "issuer");
saveState(state);
state.holderDid ??= await ensureDid("RxShield Demo Patient", "Human", "holder");
saveState(state);

let schemaStatus = await sethu.getSchemaStatus(schemaId);
if (!schemaStatus) {
  await sethu.registerSchema({ schema_id: schemaId, author_did: state.issuerDid, ...schemaFile() });
  schemaStatus = await sethu.getSchemaStatus(schemaId);
}

let issuerStatus = await sethu.getIssuerStatus(state.issuerDid, schemaId);
if (!issuerStatus) {
  try {
    await sethu.requestIssuer(state.issuerDid, schemaId);
    issuerStatus = await sethu.getIssuerStatus(state.issuerDid, schemaId);
  } catch (e) {
    issuerStatus = `not requested yet (${(e as Error).message}). Re-run after the schema is approved`;
  }
}

console.log(`
Send these to an organiser:
  Schema id : ${schemaId}   [${schemaStatus}]
  Issuer DID: ${state.issuerDid}   [${issuerStatus}]
Holder DID  : ${state.holderDid}

Re-run this command to check status. When schema is "active" and issuer is "Approved":
  npm run sethu:smoke
`);
