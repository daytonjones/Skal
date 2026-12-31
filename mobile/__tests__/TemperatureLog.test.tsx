import type { ReactElement } from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import BatchDetailScreen from "../app/(tabs)/batches/[id]";
import AddTemperatureScreen from "../app/(tabs)/batches/[id]/add-temperature";
import * as batchesApi from "../api/batches";
import { ApiError } from "../lib/apiFetch";
import { todayString } from "../lib/dates";
import { makeBatch } from "../testUtils/batchFixture";

jest.mock("../api/batches");
jest.mock("expo-image-picker", () => ({}));
jest.mock("@react-native-community/datetimepicker", () => () => null);
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: "1" }),
}));

const api = batchesApi as jest.Mocked<typeof batchesApi>;
const empty = { count: 0, next: null, previous: null, results: [] };
const reading = (id: number, date: string, temperature = "68.0", note = "") => ({
  id, batch: 1, date, temperature, note,
});
const page = (results: ReturnType<typeof reading>[], count = results.length, next: string | null = null) => ({
  count, next, previous: null, results,
});
let client: QueryClient;

function renderWithClient(ui: ReactElement) {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

async function renderDetail(batch = makeBatch()) {
  api.getBatch.mockResolvedValue(batch);
  renderWithClient(<BatchDetailScreen />);
  await screen.findByText("Test Batch");
}

beforeEach(() => {
  jest.resetAllMocks();
  api.listTastingNotes.mockResolvedValue(empty);
  api.listBottleConsumption.mockResolvedValue(empty);
  api.listBatchImages.mockResolvedValue(empty);
  api.listTemperatureLogs.mockResolvedValue(empty);
});
afterEach(() => client.clear());

describe("batch warnings", () => {
  it("shows every warning from the server", async () => {
    await renderDetail(makeBatch({ warnings: ["Too warm for this yeast.", "Feed is overdue."] }));
    expect(screen.getByText("Too warm for this yeast.")).toBeTruthy();
    expect(screen.getByText("Feed is overdue.")).toBeTruthy();
  });

  it("copes with a server that sends no warnings field", async () => {
    await renderDetail();
    expect(screen.queryByTestId("batch-warnings")).toBeNull();
  });
});

describe("temperature log", () => {
  it("lists readings for the batch", async () => {
    api.listTemperatureLogs.mockResolvedValue(page([reading(3, "2026-02-01", "71.5", "Closet")]));
    await renderDetail();
    expect(await screen.findByText("2026-02-01 — 71.5°F")).toBeTruthy();
    expect(screen.getByText("Closet")).toBeTruthy();
    expect(api.listTemperatureLogs).toHaveBeenCalledWith(1, 1);
    expect(screen.queryByText(/Load more/)).toBeNull();
  });

  it("loads the rest when there is more than one page", async () => {
    api.listTemperatureLogs.mockImplementation(async (_batch, n) =>
      n === 2
        ? page([reading(2, "2026-01-01")], 21)
        : page([reading(1, "2026-02-01")], 21, "http://x/?page=2")
    );
    await renderDetail();
    expect(await screen.findByText("Showing 1 of 21 readings")).toBeTruthy();
    fireEvent.press(screen.getByText("Load more"));
    expect(await screen.findByText("2026-01-01 — 68.0°F")).toBeTruthy();
    expect(screen.getByText("2026-02-01 — 68.0°F")).toBeTruthy();
    expect(screen.queryByText("Load more")).toBeNull();
  });

  it("says so when the log can't be loaded", async () => {
    api.listTemperatureLogs.mockRejectedValue(new ApiError(404, {}));
    await renderDetail();
    expect(await screen.findByText("Couldn't load the temperature log.")).toBeTruthy();
  });

  it("deletes only after confirmation, then refreshes the list and warnings", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    api.listTemperatureLogs.mockResolvedValue(page([reading(3, "2026-02-01", "90.0")]));
    await renderDetail(makeBatch({ warnings: ["Too warm."] }));
    api.deleteTemperatureLog.mockImplementation(async () => {
      api.getBatch.mockResolvedValue(makeBatch({ warnings: [] }));
      api.listTemperatureLogs.mockResolvedValue(empty);
    });

    fireEvent.press(await screen.findByLabelText("Delete reading 2026-02-01"));
    expect(api.deleteTemperatureLog).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0][2]!;
    await act(async () => buttons.find((b) => b.style === "destructive")!.onPress!());

    expect(api.deleteTemperatureLog).toHaveBeenCalledWith(3);
    await waitFor(() => expect(screen.queryByText("Too warm.")).toBeNull());
    await waitFor(() => expect(screen.queryByText("2026-02-01 — 90.0°F")).toBeNull());
  });

  it("shows an error when a delete fails", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    api.listTemperatureLogs.mockResolvedValue(page([reading(3, "2026-02-01")]));
    api.deleteTemperatureLog.mockRejectedValue(new ApiError(403, { detail: "Not yours." }));
    await renderDetail();
    fireEvent.press(await screen.findByLabelText("Delete reading 2026-02-01"));
    await act(async () => alert.mock.calls[0][2]!.find((b) => b.style === "destructive")!.onPress!());
    expect(await screen.findByText("Not yours.")).toBeTruthy();
  });

  it("lets the owner add a reading", async () => {
    await renderDetail();
    fireEvent.press(screen.getByText("Log temperature"));
    expect(router.push).toHaveBeenCalledWith("/batches/1/add-temperature");
  });

  it("is read-only for non-owners", async () => {
    api.listTemperatureLogs.mockResolvedValue(page([reading(3, "2026-02-01")]));
    await renderDetail(makeBatch({ is_owner: false }));
    await screen.findByText("2026-02-01 — 68.0°F");
    expect(screen.queryByText("Log temperature")).toBeNull();
    expect(screen.queryByLabelText("Delete reading 2026-02-01")).toBeNull();
  });
});

describe("add temperature", () => {
  const type = (value: string) => fireEvent.changeText(screen.getByTestId("temperature-input"), value);
  const save = () => act(async () => { fireEvent.press(screen.getByText("Save")); });

  it("saves today's reading and marks the batch and log stale", async () => {
    api.createTemperatureLog.mockResolvedValue(reading(9, todayString(), "68.5"));
    renderWithClient(<AddTemperatureScreen />);
    const invalidate = jest.spyOn(client, "invalidateQueries");
    type("68,5");
    fireEvent.changeText(screen.getByTestId("note-input"), "Closet");
    await save();
    expect(api.createTemperatureLog).toHaveBeenCalledWith({
      batch: 1, date: todayString(), temperature: "68.5", note: "Closet",
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["temperature-logs", 1] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["batches", "detail", 1] });
    expect(router.back).toHaveBeenCalled();
  });

  it.each(["", "abc", "31.9", "121"])("rejects %p without calling the server", async (value) => {
    renderWithClient(<AddTemperatureScreen />);
    type(value);
    await save();
    expect(screen.getByText("Enter a temperature from 32 to 120 °F.")).toBeTruthy();
    expect(api.createTemperatureLog).not.toHaveBeenCalled();
  });

  it("shows the server's error and stays on the screen", async () => {
    api.createTemperatureLog.mockRejectedValue(new ApiError(400, { temperature: ["Too precise."] }));
    renderWithClient(<AddTemperatureScreen />);
    type("68.55");
    await save();
    expect(await screen.findByText("Too precise.")).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });
});
