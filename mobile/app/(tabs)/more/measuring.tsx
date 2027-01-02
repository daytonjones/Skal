import { ScrollView, StyleSheet, View } from "react-native";
import { List, Text } from "react-native-paper";
import { Stack } from "expo-router";
import { GUIDES } from "../../../lib/guides";

export default function MeasuringScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Measuring Guides" }} />
      <ScrollView contentContainerStyle={styles.content}>
        {GUIDES.map((guide) => (
          <List.Accordion key={guide.title} title={guide.title}>
            <View style={styles.body}>
              {guide.intro ? <Text variant="bodyMedium" style={styles.paragraph}>{guide.intro}</Text> : null}
              {guide.steps.map((step) => (
                <View key={step.title} style={styles.paragraph}>
                  <Text variant="titleMedium">{step.title}</Text>
                  <Text variant="bodyMedium">{step.body}</Text>
                </View>
              ))}
            </View>
          </List.Accordion>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  body: { paddingHorizontal: 16, paddingTop: 8 },
  paragraph: { marginBottom: 16 },
});
