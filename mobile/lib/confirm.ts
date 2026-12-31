import { Alert } from "react-native";

/** Ask before a destructive action. `onConfirm` runs only if the user taps Delete. */
export function confirmDelete(title: string, message: string, onConfirm: () => void): void {
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: onConfirm },
  ]);
}
