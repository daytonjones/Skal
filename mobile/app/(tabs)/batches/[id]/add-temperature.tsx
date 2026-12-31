import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { TextInput, Button, Text, HelperText } from "react-native-paper";
import { useLocalSearchParams, router, Stack } from "expo-router";
import { useCreateTemperatureLog } from "../../../../hooks/useBatches";
import DateField from "../../../../components/DateField";
import { todayString } from "../../../../lib/dates";
import { firstErrorMessage } from "../../../../lib/errors";

export default function AddTemperatureScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const batchId = Number(id);
  const createMutation = useCreateTemperatureLog(batchId);
  const [date, setDate] = useState(todayString);
  const [temperature, setTemperature] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    // Some keyboards type a decimal comma.
    const value = temperature.trim().replace(",", ".");
    const degrees = Number(value);
    if (!value || !(degrees >= 32 && degrees <= 120)) {
      setError("Enter a temperature from 32 to 120 °F.");
      return;
    }
    try {
      await createMutation.mutateAsync({ batch: batchId, date, temperature: value, note });
      router.back();
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: "Log Temperature" }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text variant="titleMedium" style={styles.title}>Log a temperature reading</Text>
      <DateField label="Date" value={date} onChange={setDate} />
      <TextInput
        testID="temperature-input"
        mode="outlined"
        label="Temperature (°F)"
        value={temperature}
        onChangeText={setTemperature}
        keyboardType="decimal-pad"
        style={styles.input}
      />
      <TextInput
        testID="note-input"
        mode="outlined"
        label="Note"
        value={note}
        onChangeText={setNote}
        maxLength={200}
        style={styles.input}
      />
      {error ? <HelperText type="error">{error}</HelperText> : null}
      <Button
        mode="contained"
        onPress={handleSubmit}
        loading={createMutation.isPending}
        disabled={createMutation.isPending}
      >
        Save
      </Button>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { marginBottom: 16 },
  input: { marginBottom: 12 },
});
