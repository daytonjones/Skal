import type { BatchInput } from "../api/types";
import { todayString } from "./dates";

/** The batch checklist, labelled as on the web (apps/batches/views.py). */
export const CHECKLIST_STEPS = [
  { key: "create_must", label: "Create Must" },
  { key: "pitch_yeast", label: "Pitch Yeast" },
  { key: "fo_24h", label: "Fermaid O — 24h" },
  { key: "fo_48h", label: "Fermaid O — 48h" },
  { key: "fo_72h", label: "Fermaid O — 72h" },
  { key: "fo_1_3_break", label: "1/3 Sugar Break" },
  { key: "rack_secondary", label: "Rack to Secondary" },
  { key: "bottled", label: "Bottled" },
] as const;

export type ChecklistStepKey = (typeof CHECKLIST_STEPS)[number]["key"];

/** Same as the web's toggle: checking dates the step today, unchecking clears the date. */
export function checklistPatch(step: ChecklistStepKey, done: boolean): Partial<BatchInput> {
  return {
    [`${step}_done`]: done,
    [`${step}_date`]: done ? todayString() : null,
  };
}
