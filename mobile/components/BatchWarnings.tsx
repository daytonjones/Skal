import { View, StyleSheet } from "react-native";
import { Icon, Surface, Text, useTheme } from "react-native-paper";

export default function BatchWarnings({ warnings }: { warnings?: string[] }) {
  const { colors } = useTheme();
  if (!warnings?.length) return null;

  return (
    <Surface
      testID="batch-warnings"
      accessibilityRole="alert"
      elevation={0}
      style={[styles.box, { backgroundColor: colors.errorContainer }]}
    >
      {warnings.map((warning, index) => (
        <View key={index} style={styles.row}>
          <Icon source="alert" size={20} color={colors.onErrorContainer} />
          <Text variant="bodyMedium" style={[styles.text, { color: colors.onErrorContainer }]}>
            {warning}
          </Text>
        </View>
      ))}
    </Surface>
  );
}

const styles = StyleSheet.create({
  box: { padding: 12, borderRadius: 8, marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 4 },
  text: { flex: 1, marginLeft: 8 },
});
