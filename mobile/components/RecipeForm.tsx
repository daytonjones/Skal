import { useState } from "react";
import { View, ScrollView, StyleSheet } from "react-native";
import { TextInput, Button, Switch, Text, IconButton, HelperText } from "react-native-paper";
import type { Ingredient, Recipe, RecipeInput } from "../api/types";
import IngredientPicker from "./IngredientPicker";
import { firstErrorMessage } from "../lib/errors";

interface Props {
  initial?: Recipe;
  onSubmit: (input: RecipeInput) => Promise<void>;
  submitLabel: string;
}

interface IngredientRow {
  ingredient: Ingredient | null;
  quantity: string;
  order: number;
}

export default function RecipeForm({ initial, onSubmit, submitLabel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [batchSize, setBatchSize] = useState(initial?.batch_size ?? "5.0");
  const [instructions, setInstructions] = useState(initial?.instructions ?? "");
  const [isPublic, setIsPublic] = useState(initial?.is_public ?? false);
  const [ingredients, setIngredients] = useState<IngredientRow[]>(
    initial?.recipe_ingredients.map((ri) => ({
      ingredient: ri.ingredient,
      quantity: ri.quantity,
      order: ri.order,
    })) ?? []
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addIngredientRow() {
    setIngredients((prev) => [...prev, { ingredient: null, quantity: "", order: prev.length }]);
  }

  function updateIngredient(index: number, patch: Partial<IngredientRow>) {
    setIngredients((prev) => prev.map((ing, i) => (i === index ? { ...ing, ...patch } : ing)));
  }

  function removeIngredient(index: number) {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (ingredients.some((row) => !row.ingredient && row.quantity.trim())) {
      setError("Choose an ingredient for every row with a quantity, or remove the row.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name,
        batch_size: batchSize,
        instructions,
        is_public: isPublic,
        recipe_ingredients: ingredients
          .flatMap(({ ingredient, quantity }) => (ingredient ? [{ ingredient_id: ingredient.id, quantity }] : []))
          // Number by position: after a removal, stored order values can collide or leave gaps.
          .map((row, order) => ({ ...row, order })),
      });
    } catch (err) {
      setError(firstErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <TextInput mode="outlined" label="Name" value={name} onChangeText={setName} style={styles.input} />
      <TextInput
        mode="outlined"
        label="Batch size (gal)"
        value={batchSize}
        onChangeText={setBatchSize}
        keyboardType="decimal-pad"
        style={styles.input}
      />
      <TextInput
        mode="outlined"
        label="Instructions"
        value={instructions}
        onChangeText={setInstructions}
        multiline
        numberOfLines={6}
        style={styles.input}
      />
      <View style={styles.row}>
        <Text>Public</Text>
        <Switch value={isPublic} onValueChange={setIsPublic} />
      </View>

      <Text variant="titleMedium" style={styles.sectionTitle}>Ingredients</Text>
      {ingredients.map((ing, index) => (
        <View key={index} style={styles.ingredientRow}>
          <IngredientPicker
            value={ing.ingredient}
            onChange={(ingredient) => updateIngredient(index, { ingredient })}
            style={styles.ingredientPicker}
          />
          <TextInput
            mode="outlined"
            label="Quantity"
            value={ing.quantity}
            onChangeText={(v) => updateIngredient(index, { quantity: v })}
            style={styles.ingredientQtyInput}
            testID="ingredient-quantity"
          />
          <IconButton icon="delete" accessibilityLabel="Remove ingredient" onPress={() => removeIngredient(index)} />
        </View>
      ))}
      <Button mode="text" onPress={addIngredientRow}>Add ingredient</Button>

      {error ? <HelperText type="error">{error}</HelperText> : null}
      <Button mode="contained" onPress={handleSubmit} loading={submitting} disabled={submitting} style={styles.submit}>
        {submitLabel}
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  input: { marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  sectionTitle: { marginBottom: 8 },
  ingredientRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  ingredientPicker: { flex: 2, marginRight: 8 },
  ingredientQtyInput: { flex: 1 },
  submit: { marginTop: 24 },
});
