import { useState } from "react";
import { Platform, View, StyleSheet } from "react-native";
import { Button, IconButton } from "react-native-paper";
import DateTimePicker from "@react-native-community/datetimepicker";
import { parseDateString, toDateString } from "../lib/dates";

interface Props {
  label: string;
  /** "YYYY-MM-DD", or "" when unset. */
  value: string;
  onChange: (value: string) => void;
  clearable?: boolean;
}

export default function DateField({ label, value, onChange, clearable }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Button mode="outlined" icon="calendar" onPress={() => setOpen(true)} style={styles.button}>
          {`${label}: ${value || "not set"}`}
        </Button>
        {clearable && value ? (
          <IconButton
            icon="close"
            accessibilityLabel={`Clear ${label}`}
            onPress={() => {
              setOpen(false);
              onChange("");
            }}
          />
        ) : null}
      </View>
      {open ? (
        <DateTimePicker
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "default"}
          value={parseDateString(value) ?? new Date()}
          onValueChange={(_event, date) => {
            setOpen(false);
            onChange(toDateString(date));
          }}
          onDismiss={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center" },
  button: { flex: 1 },
});
