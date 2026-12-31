import { useState } from "react";
import { FlatList, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import {
  ActivityIndicator,
  Button,
  HelperText,
  List,
  Modal,
  Portal,
  SegmentedButtons,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";
import { useIngredients, useCreateIngredient } from "../hooks/useIngredients";
import { firstErrorMessage } from "../lib/errors";
import type { Ingredient } from "../api/types";

interface Props {
  value: Ingredient | null;
  onChange: (ingredient: Ingredient) => void;
  style?: StyleProp<ViewStyle>;
}

const TYPES: { value: Ingredient["type"]; label: string }[] = [
  { value: "honey", label: "Honey" },
  { value: "yeast", label: "Yeast" },
  { value: "additive", label: "Additive" },
];

export default function IngredientPicker({ value, onChange, style }: Props) {
  // Queries live here, not inside the Portal: Portal content renders at the
  // PaperProvider and only sees the context available there.
  const { data, isLoading, isError, refetch } = useIngredients();
  const createMutation = useCreateIngredient();
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<Ingredient["type"]>("additive");
  const [error, setError] = useState<string | null>(null);
  const theme = useTheme();
  const { height } = useWindowDimensions();

  const typed = search.trim();
  const needle = typed.toLowerCase();
  const matches = (data ?? []).filter((i) => i.name.toLowerCase().includes(needle));
  const hasExactMatch = matches.some((i) => i.name.toLowerCase() === needle);

  function open() {
    setSearch("");
    setType("additive");
    setError(null);
    setVisible(true);
  }

  function select(ingredient: Ingredient) {
    onChange(ingredient);
    setVisible(false);
  }

  async function handleCreate() {
    setError(null);
    try {
      select(await createMutation.mutateAsync({ name: typed, type }));
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }

  return (
    <View style={style}>
      <Button mode="outlined" onPress={open}>
        {value?.name ?? "Select ingredient"}
      </Button>
      <Portal>
        {/* Anchored to the top so the keyboard doesn't cover the list. */}
        <Modal
          visible={visible}
          onDismiss={() => setVisible(false)}
          style={styles.modal}
          contentContainerStyle={[styles.content, { backgroundColor: theme.colors.surface }]}
        >
          <TextInput
            mode="outlined"
            label="Search ingredients"
            accessibilityLabel="Search ingredients"
            value={search}
            onChangeText={setSearch}
            maxLength={100}
            autoCorrect={false}
          />
          {isLoading ? <ActivityIndicator style={styles.status} /> : null}
          {isError ? (
            <View style={styles.status}>
              <HelperText type="error">Couldn't load ingredients.</HelperText>
              <Button onPress={() => refetch()}>Retry</Button>
            </View>
          ) : null}
          <FlatList
            data={matches}
            keyExtractor={(item) => String(item.id)}
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: height * 0.35 }}
            renderItem={({ item }) => (
              <List.Item title={item.name} description={item.type} onPress={() => select(item)} />
            )}
            ListEmptyComponent={data ? <Text style={styles.status}>No matching ingredients.</Text> : null}
          />
          {typed && !hasExactMatch ? (
            <View style={styles.create}>
              <SegmentedButtons
                value={type}
                onValueChange={(v) => setType(v as Ingredient["type"])}
                buttons={TYPES}
              />
              <Button
                mode="contained"
                onPress={handleCreate}
                loading={createMutation.isPending}
                disabled={createMutation.isPending}
              >
                {`Add '${typed}'`}
              </Button>
            </View>
          ) : null}
          {error ? <HelperText type="error">{error}</HelperText> : null}
          <Button onPress={() => setVisible(false)}>Cancel</Button>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  modal: { justifyContent: "flex-start" },
  content: { marginHorizontal: 16, marginTop: 24, padding: 16, borderRadius: 12 },
  status: { marginVertical: 12, textAlign: "center" },
  create: { gap: 8, marginTop: 12 },
});
