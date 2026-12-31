import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as ingredientsApi from "../api/ingredients";
import type { IngredientInput } from "../api/types";

export function useIngredients() {
  return useQuery({ queryKey: ["ingredients"], queryFn: ingredientsApi.listIngredients });
}

export function useCreateIngredient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: IngredientInput) => ingredientsApi.createIngredient(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ingredients"] }),
  });
}
