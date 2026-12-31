import { useState, type ReactNode } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import { PaperProvider } from "react-native-paper";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import IngredientPicker from "../components/IngredientPicker";
import * as ingredientsApi from "../api/ingredients";
import { ApiError } from "../lib/apiFetch";
import type { Ingredient } from "../api/types";

jest.mock("../api/ingredients");
const mockedApi = ingredientsApi as jest.Mocked<typeof ingredientsApi>;

const list: Ingredient[] = [
  { id: 1, name: "Wildflower honey", type: "honey" },
  { id: 2, name: "Cinnamon", type: "additive" },
];

// PaperProvider (and its Portal host) outside the QueryClientProvider: the
// stricter order, proving nothing inside the Portal needs the query context.
function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <PaperProvider>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </PaperProvider>
  );
}

const onChange = jest.fn();

function Harness() {
  const [value, setValue] = useState<Ingredient | null>(null);
  return (
    <IngredientPicker
      value={value}
      onChange={(ing) => {
        onChange(ing);
        setValue(ing);
      }}
    />
  );
}

async function open() {
  fireEvent.press(screen.getByText("Select ingredient"));
  return screen.findByLabelText("Search ingredients");
}

describe("IngredientPicker", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockedApi.listIngredients.mockResolvedValue(list);
  });

  it("filters the list and selects an ingredient", async () => {
    render(<Harness />, { wrapper });
    const search = await open();
    await screen.findByText("Wildflower honey");
    fireEvent.changeText(search, "cinn");
    expect(screen.queryByText("Wildflower honey")).toBeNull();
    fireEvent.press(screen.getByText("Cinnamon"));
    expect(onChange).toHaveBeenCalledWith(list[1]);
    // Paper's exit animation never finishes under jest, so the Modal stays
    // mounted; a closed one stops taking touches.
    expect(screen.getByTestId("modal").props.pointerEvents).toBe("none");
    // The button now shows the choice (the list row is still mounted too).
    expect(screen.getByRole("button", { name: "Cinnamon" })).toBeTruthy();
  });

  it("does not offer to add an exact (case-insensitive) match", async () => {
    render(<Harness />, { wrapper });
    const search = await open();
    await screen.findByText("Cinnamon");
    fireEvent.changeText(search, "  CINNAMON ");
    expect(screen.queryByText(/^Add '/)).toBeNull();
  });

  it("creates a new ingredient, defaulting to additive", async () => {
    const created: Ingredient = { id: 9, name: "Vanilla", type: "additive" };
    mockedApi.createIngredient.mockResolvedValue(created);
    render(<Harness />, { wrapper });
    const search = await open();
    fireEvent.changeText(search, " Vanilla ");
    fireEvent.press(screen.getByText("Add 'Vanilla'"));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(created));
    expect(mockedApi.createIngredient).toHaveBeenCalledWith({ name: "Vanilla", type: "additive" });
  });

  it("creates with the chosen type", async () => {
    mockedApi.createIngredient.mockResolvedValue({ id: 9, name: "Buckwheat", type: "honey" });
    render(<Harness />, { wrapper });
    const search = await open();
    fireEvent.changeText(search, "Buckwheat");
    fireEvent.press(screen.getByText("Honey"));
    fireEvent.press(screen.getByText("Add 'Buckwheat'"));
    await waitFor(() =>
      expect(mockedApi.createIngredient).toHaveBeenCalledWith({ name: "Buckwheat", type: "honey" })
    );
  });

  it("shows create errors and keeps the dialog open", async () => {
    mockedApi.createIngredient.mockRejectedValue(new ApiError(400, { name: ["Name is too long."] }));
    render(<Harness />, { wrapper });
    const search = await open();
    fireEvent.changeText(search, "Vanilla");
    fireEvent.press(screen.getByText("Add 'Vanilla'"));
    expect(await screen.findByText("Name is too long.")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows load errors and can retry", async () => {
    mockedApi.listIngredients.mockRejectedValueOnce(new Error("boom"));
    render(<Harness />, { wrapper });
    await open();
    expect(await screen.findByText("Couldn't load ingredients.")).toBeTruthy();
    fireEvent.press(screen.getByText("Retry"));
    expect(await screen.findByText("Cinnamon")).toBeTruthy();
  });
});
