import type { ReactNode } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import { PaperProvider } from "react-native-paper";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RecipeForm from "../components/RecipeForm";
import * as ingredientsApi from "../api/ingredients";
import type { Recipe } from "../api/types";

jest.mock("../api/ingredients");
// The native Switch behind the "Public" toggle doesn't render under jest.
jest.mock("react-native/Libraries/Components/Switch/Switch", () => ({ __esModule: true, default: () => null }));
const mockedApi = ingredientsApi as jest.Mocked<typeof ingredientsApi>;

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <PaperProvider>{children}</PaperProvider>
    </QueryClientProvider>
  );
}

const recipe: Recipe = {
  id: 1,
  name: "Mead",
  batch_size: "5.0",
  instructions: "",
  is_public: false,
  is_owner: true,
  recipe_ingredients: [
    { id: 10, ingredient: { id: 7, name: "Orange peel", type: "additive" }, quantity: "2 oz", order: 0 },
  ],
};

describe("RecipeForm ingredients", () => {
  const onSubmit = jest.fn();

  beforeEach(() => {
    jest.resetAllMocks();
    mockedApi.listIngredients.mockResolvedValue([{ id: 3, name: "Clover honey", type: "honey" }]);
  });

  it("shows existing ingredient names and submits their ids", async () => {
    render(<RecipeForm initial={recipe} onSubmit={onSubmit} submitLabel="Save" />, { wrapper });
    expect(screen.getByText("Orange peel")).toBeTruthy();
    fireEvent.press(screen.getByText("Save"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].recipe_ingredients).toEqual([
      { ingredient_id: 7, quantity: "2 oz", order: 0 },
    ]);
  });

  it("submits a picked ingredient", async () => {
    render(<RecipeForm onSubmit={onSubmit} submitLabel="Save" />, { wrapper });
    fireEvent.press(screen.getByText("Add ingredient"));
    fireEvent.press(screen.getByText("Select ingredient"));
    fireEvent.press(await screen.findByText("Clover honey"));
    fireEvent.changeText(screen.getByTestId("ingredient-quantity"), "3 lb");
    fireEvent.press(screen.getByText("Save"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].recipe_ingredients).toEqual([
      { ingredient_id: 3, quantity: "3 lb", order: 0 },
    ]);
  });

  it("refuses to save a quantity with no ingredient chosen", async () => {
    render(<RecipeForm initial={recipe} onSubmit={onSubmit} submitLabel="Save" />, { wrapper });
    fireEvent.press(screen.getByText("Add ingredient"));
    const quantities = screen.getAllByTestId("ingredient-quantity");
    fireEvent.changeText(quantities[1], "1 tsp");
    fireEvent.press(screen.getByText("Save"));
    expect(await screen.findByText(/Choose an ingredient/)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("drops completely blank rows", async () => {
    render(<RecipeForm onSubmit={onSubmit} submitLabel="Save" />, { wrapper });
    fireEvent.press(screen.getByText("Add ingredient"));
    fireEvent.press(screen.getByText("Save"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].recipe_ingredients).toEqual([]);
  });
});
