/**
 * Conversions between the API's "YYYY-MM-DD" strings and Date objects, always in
 * the device's local time. `new Date("2026-01-01")` and `toISOString()` are UTC
 * and shift the day by one in many timezones, so don't use them for these.
 */
export function toDateString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local noon of that day, or null if the string isn't a real date. */
export function parseDateString(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  return toDateString(date) === value ? date : null;
}

export function todayString(): string {
  return toDateString(new Date());
}
