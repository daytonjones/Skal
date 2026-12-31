import { useState } from "react";
import { FlatList, View, StyleSheet } from "react-native";
import { Text, List, IconButton, TextInput, Button, ActivityIndicator, HelperText } from "react-native-paper";
import { Stack } from "expo-router";
import { usePantry, useCreatePantryItem, useDeletePantryItem } from "../../../hooks/usePantry";
import { firstErrorMessage } from "../../../lib/errors";
import { confirmDelete } from "../../../lib/confirm";
import IngredientPicker from "../../../components/IngredientPicker";
import type { Ingredient, PantryItem } from "../../../api/types";

export default function PantryScreen() {
  const { data, isLoading, isError } = usePantry();
  const createMutation = useCreatePantryItem();
  const deleteMutation = useDeletePantryItem();
  const [ingredient, setIngredient] = useState<Ingredient | null>(null);
  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: "Pantry" }} />
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      </>
    );
  }

  if (isError) {
    return (
      <>
        <Stack.Screen options={{ title: "Pantry" }} />
        <View style={styles.center}>
          <Text>Couldn't load your pantry.</Text>
        </View>
      </>
    );
  }

  async function handleAdd() {
    if (!ingredient) {
      setError("Choose an ingredient first.");
      return;
    }
    setError(null);
    try {
      await createMutation.mutateAsync({
        ingredient_id: ingredient.id,
        quantity,
        notes: "",
      });
      setIngredient(null);
      setQuantity("");
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }

  function handleDelete(item: PantryItem) {
    confirmDelete("Delete pantry item", `Remove ${item.ingredient.name} from your pantry?`, () => {
      setError(null);
      deleteMutation.mutate(item.id, { onError: (err) => setError(firstErrorMessage(err)) });
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: "Pantry" }} />
      <View style={styles.container}>
      <FlatList
        data={data?.results ?? []}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <List.Item
            title={item.ingredient.name}
            description={item.quantity}
            right={() => (
              <IconButton
                icon="delete"
                accessibilityLabel={`Delete ${item.ingredient.name}`}
                onPress={() => handleDelete(item)}
              />
            )}
          />
        )}
        ListEmptyComponent={<Text style={styles.empty}>Your pantry is empty.</Text>}
      />
      {error ? <HelperText type="error">{error}</HelperText> : null}
      <View style={styles.addRow}>
        <IngredientPicker
          value={ingredient}
          onChange={(picked) => {
            setIngredient(picked);
            setError(null);
          }}
          style={styles.picker}
        />
        <TextInput
          mode="outlined"
          label="Quantity"
          value={quantity}
          onChangeText={setQuantity}
          style={styles.qtyInput}
        />
        <Button mode="contained" onPress={handleAdd} loading={createMutation.isPending}>
          Add
        </Button>
      </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", marginTop: 32 },
  addRow: { flexDirection: "row", alignItems: "center", padding: 12, gap: 8 },
  picker: { flex: 1 },
  qtyInput: { flex: 1 },
});
