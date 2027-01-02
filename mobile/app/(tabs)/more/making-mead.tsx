import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { Stack } from "expo-router";
import { MAKING_MEAD } from "../../../lib/guides";

export default function MakingMeadScreen() {
  return (
    <>
      <Stack.Screen options={{ title: MAKING_MEAD.title }} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="bodyMedium" style={styles.paragraph}>{MAKING_MEAD.intro}</Text>
        {MAKING_MEAD.steps.map((step) => (
          <View key={step.title} style={styles.paragraph}>
            <Text variant="titleMedium">{step.title}</Text>
            <Text variant="bodyMedium">{step.body}</Text>
          </View>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  paragraph: { marginBottom: 16 },
});
