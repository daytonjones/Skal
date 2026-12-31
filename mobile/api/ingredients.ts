import { apiFetch } from "../lib/apiFetch";
import type { Ingredient, IngredientInput } from "./types";

export function listIngredients(): Promise<Ingredient[]> {
  return apiFetch<Ingredient[]>("/api/v1/ingredients/");
}

/** Returns the existing ingredient if the name already matches (case-insensitive). */
export function createIngredient(input: IngredientInput): Promise<Ingredient> {
  return apiFetch<Ingredient>("/api/v1/ingredients/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
