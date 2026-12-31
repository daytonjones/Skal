import type { Batch } from "../api/types";

export function makeBatch(overrides: Partial<Batch> = {}): Batch {
  const steps = [
    "create_must", "pitch_yeast", "fo_24h", "fo_48h",
    "fo_72h", "fo_1_3_break", "rack_secondary", "bottled",
  ];
  const checklist = Object.fromEntries(
    steps.flatMap((s) => [[`${s}_done`, false], [`${s}_date`, null], [`${s}_note`, ""]])
  );
  return {
    id: 1, recipe: null, name: "Test Batch", batch_size: "5.0", og: "1.090", fg: null,
    primary_date: "2026-01-01", secondary_date: null, bottling_date: null, notes: "",
    is_public: false, is_owner: true, bottle_count: null, storage_location: "",
    stage: "planned", checklist_progress: 0, abv: null, bottles_remaining: null,
    ...checklist,
    ...overrides,
  } as Batch;
}
