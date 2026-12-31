import type { ReactNode } from "react";
import { Alert, type AlertButton } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import { PaperProvider } from "react-native-paper";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PantryScreen from "../app/(tabs)/more/pantry";
import RecipeDetailScreen from "../app/(tabs)/recipes/[id]";
import * as pantryApi from "../api/pantry";
import * as recipesApi from "../api/recipes";
import * as ingredientsApi from "../api/ingredients";

jest.mock("../api/pantry");
jest.mock("../api/recipes");
jest.mock("../api/ingredients");
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({ id: "5" }),
  Stack: { Screen: () => null },
}));

const pantry = pantryApi as jest.Mocked<typeof pantryApi>;
const recipes = recipesApi as jest.Mocked<typeof recipesApi>;
const ingredients = ingredientsApi as jest.Mocked<typeof ingredientsApi>;

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <PaperProvider>{children}</PaperProvider>
    </QueryClientProvider>
  );
}

let alert: jest.SpyInstance;
const buttons = (): AlertButton[] => alert.mock.calls[0][2];
const confirm = () => act(async () => buttons().find((b) => b.style === "destructive")!.onPress!());

beforeEach(() => {
  jest.resetAllMocks();
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  ingredients.listIngredients.mockResolvedValue([{ id: 3, name: "Clover honey", type: "honey" }]);
  pantry.listPantry.mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [{ id: 4, ingredient: { id: 7, name: "Orange peel", type: "additive" }, quantity: "2 oz", notes: "" }],
  });
  recipes.getRecipe.mockResolvedValue({
    id: 5,
    name: "Mead",
    batch_size: "5.0",
    instructions: "",
    is_public: false,
    is_owner: true,
    recipe_ingredients: [],
  });
});

describe("pantry", () => {
  it("deletes only after confirmation", async () => {
    render(<PantryScreen />, { wrapper });
    fireEvent.press(await screen.findByLabelText("Delete Orange peel"));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(pantry.deletePantryItem).not.toHaveBeenCalled();
    await confirm();
    expect(pantry.deletePantryItem).toHaveBeenCalledWith(4);
  });

  it("shows an error when a delete fails", async () => {
    pantry.deletePantryItem.mockRejectedValue(new Error("boom"));
    render(<PantryScreen />, { wrapper });
    fireEvent.press(await screen.findByLabelText("Delete Orange peel"));
    await confirm();
    expect(await screen.findByText(/Something went wrong/)).toBeTruthy();
  });

  it("adds the picked ingredient", async () => {
    pantry.createPantryItem.mockResolvedValue({
      id: 8,
      ingredient: { id: 3, name: "Clover honey", type: "honey" },
      quantity: "",
      notes: "",
    });
    render(<PantryScreen />, { wrapper });
    fireEvent.press(await screen.findByText("Select ingredient"));
    fireEvent.press(await screen.findByText("Clover honey"));
    fireEvent.press(screen.getByText("Add"));
    await waitFor(() =>
      expect(pantry.createPantryItem).toHaveBeenCalledWith({ ingredient_id: 3, quantity: "", notes: "" })
    );
  });

  it("says so when Add is pressed with no ingredient", async () => {
    render(<PantryScreen />, { wrapper });
    fireEvent.press(await screen.findByText("Add"));
    expect(screen.getByText("Choose an ingredient first.")).toBeTruthy();
    expect(pantry.createPantryItem).not.toHaveBeenCalled();
  });
});

describe("recipe detail", () => {
  it("deletes only after confirmation", async () => {
    render(<RecipeDetailScreen />, { wrapper });
    fireEvent.press(await screen.findByText("Delete"));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(recipes.deleteRecipe).not.toHaveBeenCalled();
    await confirm();
    expect(recipes.deleteRecipe).toHaveBeenCalledWith(5);
  });
});
