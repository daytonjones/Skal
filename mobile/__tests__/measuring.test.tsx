import { render, fireEvent } from "@testing-library/react-native";
import { PaperProvider } from "react-native-paper";
import MeasuringScreen from "../app/(tabs)/more/measuring";

import MakingMeadScreen from "../app/(tabs)/more/making-mead";

jest.mock("expo-router", () => ({ Stack: { Screen: () => null } }));

it("lists every guide and opens one", async () => {
  const screen = await render(<PaperProvider><MeasuringScreen /></PaperProvider>);
  for (const title of ["Reading a Hydrometer", "Refractometer", "Thermometer", "pH meter or strips", "Acid test kit (TA)", "Brix vs. gravity"]) {
    expect(screen.getByText(title)).toBeTruthy();
  }
  await fireEvent.press(screen.getByText("Refractometer"));
  expect(screen.getByText("1. Calibrate")).toBeTruthy();
});

it("shows the basic mead guide", async () => {
  const screen = await render(<PaperProvider><MakingMeadScreen /></PaperProvider>);
  expect(screen.getByText("8. Bottle it")).toBeTruthy();
});
