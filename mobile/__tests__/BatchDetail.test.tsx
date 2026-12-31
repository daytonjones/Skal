import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import BatchDetailScreen from "../app/(tabs)/batches/[id]";
import * as batchesApi from "../api/batches";
import { ApiError } from "../lib/apiFetch";
import { CHECKLIST_STEPS } from "../lib/checklist";
import { todayString } from "../lib/dates";
import { makeBatch } from "../testUtils/batchFixture";

jest.mock("../api/batches");
jest.mock("expo-image-picker", () => ({}));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: "1" }),
}));

const api = batchesApi as jest.Mocked<typeof batchesApi>;
const empty = { count: 0, next: null, previous: null, results: [] };
let client: QueryClient;

async function renderScreen(batch = makeBatch()) {
  api.getBatch.mockResolvedValue(batch);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(
    <QueryClientProvider client={client}>
      <BatchDetailScreen />
    </QueryClientProvider>
  );
  await screen.findByText("Test Batch");
}

/** Like the server: the PATCH response and later GETs both show the saved batch. */
function saveReturns(batch: ReturnType<typeof makeBatch>) {
  api.updateBatch.mockImplementation(async () => {
    api.getBatch.mockResolvedValue(batch);
    return batch;
  });
}

const box = (label: string) => screen.getByRole("checkbox", { name: new RegExp(label) });

beforeEach(() => {
  jest.resetAllMocks();
  api.listTastingNotes.mockResolvedValue(empty);
  api.listBottleConsumption.mockResolvedValue(empty);
  api.listBatchImages.mockResolvedValue(empty);
  api.listTemperatureLogs.mockResolvedValue(empty);
});
afterEach(() => client.clear());

describe("batch checklist", () => {
  it("shows the eight steps with the web labels and set dates", async () => {
    await renderScreen(makeBatch({ create_must_done: true, create_must_date: "2026-01-02" }));
    expect(CHECKLIST_STEPS.map((s) => s.label)).toEqual([
      "Create Must", "Pitch Yeast", "Fermaid O — 24h", "Fermaid O — 48h",
      "Fermaid O — 72h", "1/3 Sugar Break", "Rack to Secondary", "Bottled",
    ]);
    for (const step of CHECKLIST_STEPS) expect(screen.getByText(step.label)).toBeTruthy();
    expect(screen.getByText("2026-01-02")).toBeTruthy();
    expect(box("Create Must").props.accessibilityState.checked).toBe(true);
  });

  it("checking saves immediately with today's local date", async () => {
    await renderScreen();
    const today = todayString();
    saveReturns(makeBatch({ pitch_yeast_done: true, pitch_yeast_date: today }));
    fireEvent.press(box("Pitch Yeast"));
    await waitFor(() =>
      expect(api.updateBatch).toHaveBeenCalledWith(1, { pitch_yeast_done: true, pitch_yeast_date: today })
    );
    await screen.findByText(today);
    expect(box("Pitch Yeast").props.accessibilityState.checked).toBe(true);
  });

  it("unchecking clears the date", async () => {
    await renderScreen(makeBatch({ bottled_done: true, bottled_date: "2026-03-04" }));
    saveReturns(makeBatch());
    fireEvent.press(box("Bottled"));
    await waitFor(() =>
      expect(api.updateBatch).toHaveBeenCalledWith(1, { bottled_done: false, bottled_date: null })
    );
    await waitFor(() => expect(screen.queryByText("2026-03-04")).toBeNull());
  });

  it("ignores further taps while a save is in flight", async () => {
    await renderScreen();
    let finish!: () => void;
    api.updateBatch.mockImplementation(
      () => new Promise((resolve) => { finish = () => resolve(makeBatch({ create_must_done: true })); })
    );
    const first = box("Create Must");
    const other = box("Pitch Yeast");
    await act(async () => {
      fireEvent.press(first);
      fireEvent.press(first);
      fireEvent.press(other);
    });
    expect(api.updateBatch).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  it("shows an error when saving fails and allows retrying", async () => {
    await renderScreen();
    api.updateBatch.mockRejectedValue(new ApiError(400, { detail: "Nope, not saved." }));
    fireEvent.press(box("Create Must"));
    await screen.findByText("Nope, not saved.");
    expect(box("Create Must").props.accessibilityState.checked).toBe(false);
    fireEvent.press(box("Create Must"));
    await waitFor(() => expect(api.updateBatch).toHaveBeenCalledTimes(2));
  });

  it("does not let non-owners toggle", async () => {
    await renderScreen(makeBatch({ is_owner: false }));
    fireEvent.press(box("Create Must"));
    expect(box("Create Must").props.accessibilityState.disabled).toBe(true);
    expect(api.updateBatch).not.toHaveBeenCalled();
  });
});

describe("batch delete", () => {
  it("deletes nothing until confirmed", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await renderScreen();
    api.deleteBatch.mockResolvedValue(undefined);

    fireEvent.press(screen.getByText("Delete"));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(api.deleteBatch).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2]!;
    await act(async () => buttons.find((b) => b.style === "destructive")!.onPress!());
    await waitFor(() => expect(api.deleteBatch).toHaveBeenCalledWith(1));
  });
});

describe("editing a batch", () => {
  it("shows the warnings the server returns with the saved batch", async () => {
    await renderScreen(makeBatch({ warnings: ["Old warning."] }));
    saveReturns(makeBatch({ pitch_yeast_done: true, warnings: ["New warning."] }));
    fireEvent.press(box("Pitch Yeast"));
    await screen.findByText("New warning.");
    expect(screen.queryByText("Old warning.")).toBeNull();
  });
});
