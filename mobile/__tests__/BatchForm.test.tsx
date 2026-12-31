import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import BatchForm from "../components/BatchForm";
import { todayString } from "../lib/dates";
import { makeBatch } from "../testUtils/batchFixture";

jest.mock("@react-native-community/datetimepicker", () => {
  const { View } = require("react-native");
  return { __esModule: true, default: (props: object) => <View testID="date-picker" {...props} /> };
});

function pick(label: string, date: Date) {
  fireEvent.press(screen.getByRole("button", { name: new RegExp(`^${label}:`) }));
  act(() => screen.getByTestId("date-picker").props.onValueChange({}, date));
}

async function submit(onSubmit: jest.Mock) {
  fireEvent.press(screen.getByText("Save"));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  return onSubmit.mock.calls[0][0];
}

function renderForm(initial = makeBatch()) {
  const onSubmit = jest.fn().mockResolvedValue(undefined);
  render(<BatchForm initial={initial} submitLabel="Save" onSubmit={onSubmit} />);
  return onSubmit;
}

describe("BatchForm dates", () => {
  it("opens the picker on the stored day and submits the picked local day", async () => {
    const onSubmit = renderForm();
    fireEvent.press(screen.getByRole("button", { name: /^Primary date:/ }));
    const value: Date = screen.getByTestId("date-picker").props.value;
    expect([value.getFullYear(), value.getMonth(), value.getDate()]).toEqual([2026, 0, 1]);
    act(() => screen.getByTestId("date-picker").props.onValueChange({}, new Date(2026, 1, 28, 23, 30)));
    expect(screen.queryByTestId("date-picker")).toBeNull();
    expect((await submit(onSubmit)).primary_date).toBe("2026-02-28");
  });

  it("dismissing the picker keeps the date", async () => {
    const onSubmit = renderForm();
    fireEvent.press(screen.getByRole("button", { name: /^Primary date:/ }));
    act(() => screen.getByTestId("date-picker").props.onDismiss());
    expect(screen.queryByTestId("date-picker")).toBeNull();
    expect((await submit(onSubmit)).primary_date).toBe("2026-01-01");
  });

  it("sets optional secondary and bottling dates", async () => {
    const onSubmit = renderForm();
    pick("Secondary date", new Date(2026, 2, 1));
    pick("Bottling date", new Date(2026, 5, 15));
    const input = await submit(onSubmit);
    expect(input.secondary_date).toBe("2026-03-01");
    expect(input.bottling_date).toBe("2026-06-15");
  });

  it("clears optional dates to null", async () => {
    const onSubmit = renderForm(makeBatch({ secondary_date: "2026-03-01", bottling_date: "2026-06-15" }));
    fireEvent.press(screen.getByRole("button", { name: "Clear Secondary date" }));
    fireEvent.press(screen.getByRole("button", { name: "Clear Bottling date" }));
    const input = await submit(onSubmit);
    expect(input.secondary_date).toBeNull();
    expect(input.bottling_date).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear Primary date" })).toBeNull();
  });

  it("requires a primary date", async () => {
    const onSubmit = jest.fn();
    render(<BatchForm submitLabel="Save" onSubmit={onSubmit} />);
    fireEvent.press(screen.getByText("Save"));
    await screen.findByText("Primary date is required.");
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("BatchForm checklist", () => {
  it("dates only the steps that were toggled", async () => {
    const onSubmit = renderForm(
      makeBatch({ create_must_done: true, create_must_date: "2026-01-02", bottled_done: true, bottled_date: "2026-01-03" })
    );
    fireEvent(screen.getByLabelText("Pitch Yeast"), "valueChange", true);
    fireEvent(screen.getByLabelText("Bottled"), "valueChange", false);
    const input = await submit(onSubmit);
    expect(input).toMatchObject({
      pitch_yeast_done: true, pitch_yeast_date: todayString(),
      bottled_done: false, bottled_date: null,
      create_must_done: true,
    });
    expect(input).not.toHaveProperty("create_must_date");
  });
});
