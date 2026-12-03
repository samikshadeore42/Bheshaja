/** Data-minimisation guard: which requested fields does a pharmacy actually need? */
export function neededFields(scheduleClass: string): string[] {
  // Safety flags are mandatory for the clash check. A patient name is kept only
  // for H1/X sales, where pharmacies have register-keeping duties.
  return ["H1", "X"].includes(scheduleClass) ? ["clinicalSafetyFlags", "patientFullName"] : ["clinicalSafetyFlags"];
}

export function auditRequest(requested: string[], scheduleClass: string) {
  const needed = neededFields(scheduleClass);
  const excessive = requested.filter((f) => !needed.includes(f));
  return { overAsk: excessive.length > 0, excessive, safePreset: needed };
}
