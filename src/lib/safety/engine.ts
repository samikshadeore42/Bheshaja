// Deterministic demo ruleset (from the team blueprint). Not clinical advice and
// not a complete interaction database. No LLM is involved in any decision.
export type Severity = "FATAL" | "CRITICAL" | "HIGH";

export interface Rule {
  /** Matches a patient safety flag, or the prescribed drug where `drug` is set. */
  flag?: string;
  drug?: string;
  clashesWith: string[];
  severity: Severity;
  message: string;
  action: string;
}

export const RULES: Rule[] = [
  { flag: "Anticoagulant:Warfarin", clashesWith: ["aspirin"], severity: "CRITICAL", message: "Severe gastrointestinal / internal bleeding risk", action: "Suggest paracetamol 500mg" },
  { flag: "Anticoagulant:Warfarin", clashesWith: ["ibuprofen"], severity: "CRITICAL", message: "NSAID with anticoagulant: haemorrhage risk", action: "Suggest paracetamol 500mg" },
  { flag: "Allergy:Penicillin", clashesWith: ["amoxicillin"], severity: "FATAL", message: "Anaphylaxis risk", action: "Refer to prescriber (azithromycin is a common alternative)" },
  { flag: "SSRI:Sertraline", clashesWith: ["tramadol"], severity: "HIGH", message: "Serotonin syndrome and seizure risk", action: "Consult prescriber" },
  { flag: "ScheduleH1:Alprazolam", drug: "alprazolam", clashesWith: ["codeine", "opioid"], severity: "CRITICAL", message: "Combined central nervous system and respiratory depression", action: "Block dispensing" },
];

export interface Alert { item: string; severity: Severity; message: string; action: string }

export function parseFlags(raw: string): string[] {
  return raw.split(",").map((s) => s.trim()).filter((s) => s && s.toLowerCase() !== "none");
}

export function evaluateCart(input: { prescribedDrug: string; flags: string; otcItems: string[] }): Alert[] {
  const flags = parseFlags(input.flags).map((f) => f.toLowerCase());
  const items = [input.prescribedDrug, ...input.otcItems];
  const alerts: Alert[] = [];
  for (const rule of RULES) {
    const byFlag = rule.flag !== undefined && flags.includes(rule.flag.toLowerCase());
    const byDrug = rule.drug !== undefined && input.prescribedDrug.toLowerCase().includes(rule.drug);
    if (!byFlag && !byDrug) continue;
    for (const item of items) {
      if (rule.clashesWith.some((d) => item.toLowerCase().includes(d))) {
        alerts.push({ item, severity: rule.severity, message: rule.message, action: rule.action });
      }
    }
  }
  return alerts;
}
