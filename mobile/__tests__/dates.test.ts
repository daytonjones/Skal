import { toDateString, parseDateString, todayString } from "../lib/dates";

// The local-time getters make these meaningful in any TZ; also run with e.g.
// TZ=Pacific/Auckland and TZ=America/Los_Angeles to catch UTC conversions.
describe("dates", () => {
  it("parses YYYY-MM-DD as that calendar day in local time", () => {
    const d = parseDateString("2026-03-01")!;
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 2, 1]);
  });

  it("formats the local calendar day, even just after or before midnight", () => {
    expect(toDateString(new Date(2026, 0, 1, 0, 5))).toBe("2026-01-01");
    expect(toDateString(new Date(2026, 11, 31, 23, 55))).toBe("2026-12-31");
  });

  it("round-trips every day of a leap year, across DST changes", () => {
    for (let i = 0; i < 366; i++) {
      const s = toDateString(new Date(2028, 0, 1 + i));
      expect(toDateString(parseDateString(s)!)).toBe(s);
    }
  });

  it("returns null for empty or invalid input", () => {
    expect(parseDateString("")).toBeNull();
    expect(parseDateString("2026-02-30")).toBeNull();
    expect(parseDateString("nope")).toBeNull();
  });

  it("todayString is the local date", () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 4, 9, 23, 59));
    expect(todayString()).toBe("2026-05-09");
    jest.useRealTimers();
  });
});
