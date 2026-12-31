import { ScrollView, StyleSheet } from "react-native";
import { Text } from "react-native-paper";
import { Stack } from "expo-router";

const STEPS: { title: string; body: string }[] = [
  {
    title: "1. Take a clean sample",
    body: "Sanitize the hydrometer and test jar, then draw a sample without contaminating the batch.",
  },
  {
    title: "2. Spin it",
    body: "Spin the hydrometer to shed bubbles, which make it read high. Make sure it floats freely and doesn't touch the sides.",
  },
  {
    title: "3. Read at eye level",
    body: "Read where the flat surface of the liquid crosses the scale. Ignore the meniscus curving up the glass and stem.",
  },
  {
    title: "4. Correct for temperature",
    body: "Check your hydrometer's calibration temperature (usually 60°F or 68°F). Warmer samples read low; colder samples read high.",
  },
  {
    title: "5. Record OG and FG",
    body: "Record the original gravity (OG) before pitching yeast. Record the final gravity (FG) when two readings several days apart match.",
  },
  {
    title: "6. Check the calibration",
    body: "Distilled water at the calibration temperature should read 1.000. If it doesn't, apply the offset to your readings.",
  },
];

export default function HydrometerScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Reading a Hydrometer" }} />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {STEPS.map((step) => (
          <Text key={step.title} variant="bodyMedium" style={styles.paragraph}>
            <Text variant="titleMedium">{step.title}</Text>
            {"\n"}
            {step.body}
          </Text>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  paragraph: { marginBottom: 16 },
});
