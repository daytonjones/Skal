import { useRef, useState } from "react";
import { View } from "react-native";
import { Checkbox, HelperText, List } from "react-native-paper";
import type { Batch } from "../api/types";
import { useUpdateBatch } from "../hooks/useBatches";
import { CHECKLIST_STEPS, checklistPatch, type ChecklistStepKey } from "../lib/checklist";
import { firstErrorMessage } from "../lib/errors";

export default function BatchChecklist({ batch }: { batch: Batch }) {
  const updateMutation = useUpdateBatch(batch.id);
  // A ref, not state: two taps can land before a re-render disables the rows.
  const saving = useRef(false);
  const [savingStep, setSavingStep] = useState<ChecklistStepKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(step: ChecklistStepKey, done: boolean) {
    if (!batch.is_owner || saving.current) return;
    saving.current = true;
    setSavingStep(step);
    setError(null);
    try {
      await updateMutation.mutateAsync(checklistPatch(step, done));
    } catch (err) {
      setError(firstErrorMessage(err));
    } finally {
      saving.current = false;
      setSavingStep(null);
    }
  }

  const disabled = !batch.is_owner || savingStep !== null;

  return (
    <List.Section title="Checklist">
      {CHECKLIST_STEPS.map((step) => {
        const done = batch[`${step.key}_done`];
        return (
          <List.Item
            key={step.key}
            title={step.label}
            description={batch[`${step.key}_date`] ?? undefined}
            disabled={disabled}
            onPress={() => toggle(step.key, !done)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done, disabled, busy: savingStep === step.key }}
            left={({ style }) => (
              <View style={style} pointerEvents="none">
                <Checkbox.Android status={done ? "checked" : "unchecked"} disabled={!batch.is_owner} />
              </View>
            )}
          />
        );
      })}
      {error ? <HelperText type="error">{error}</HelperText> : null}
    </List.Section>
  );
}
