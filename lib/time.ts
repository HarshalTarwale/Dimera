/** The salon runs on Dubai time regardless of where the visitor is. */
const SALON_TZ = "Asia/Dubai";

/** Today's date at the salon, as YYYY-MM-DD. */
export const salonToday = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: SALON_TZ });

/** The current time at the salon, as HH:MM (24h). */
export const salonNow = () =>
  new Date().toLocaleTimeString("en-GB", {
    timeZone: SALON_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

/** True when a slot on `date` has already started (only possible today). */
export const isPastSlot = (date: string, time: string) =>
  date === salonToday() && time <= salonNow();

/** "2026-10-21" → "Wednesday, 21 October". */
export const formatDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });

/** True for a real YYYY-MM-DD calendar date (rejects 2030-99-99, 2030-02-31). */
export function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** "2026-10-31" + 1 → "2026-11-01". */
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "2026-10-21" → "Wed 21 Oct 2026". */
export const formatShortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`)
    .toLocaleDateString("en-GB", {
      timeZone: "UTC",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    .replace(",", "");

/** An instant shown in salon time: "21 Oct 2026, 14:05". */
export const formatTimestamp = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: SALON_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
