import { salonCloses, stylists } from "./data";

/** The real artisans: "any" is a preference, not a person. */
export const artisanIds = stylists.filter((s) => s.id !== "any").map((s) => s.id);

/** Statuses that hold an artisan's time. Cancelled, declined and no-shows don't. */
export const holdingStatuses = ["pending", "confirmed", "completed"] as const;

export const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export const fromMinutes = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** True when a visit starting at `time` would run past closing time. */
export const runsPastClosing = (time: string, minutes: number) =>
  toMinutes(time) + minutes > toMinutes(salonCloses);

/** One booking's claim on the day, in minutes since midnight. */
export type Block = { id?: string; stylist: string; start: number; end: number };

const isArtisan = (id: string) => artisanIds.includes(id);

export type SlotCheck = {
  /** The slot can be booked. */
  ok: boolean;
  /** Overlapping bookings for the same artisan. */
  clashes: Block[];
  /** Nobody is clashing with this artisan, but every artisan is taken. */
  full: boolean;
  /** Artisans who could take it (empty when the slot can't be booked). */
  free: string[];
};

/**
 * Can `stylist` take [start, end)? A named artisan must have nothing overlapping.
 * Bookings with no artisan ("any") still need someone in the end, so they use up
 * capacity too: the slot is bookable only while free artisans outnumber them.
 * The same rule is written in SQL in lib/slots.ts; keep the two in step.
 */
export function checkSlot(
  blocks: Block[],
  stylist: string,
  start: number,
  end: number,
): SlotCheck {
  const overlapping = blocks.filter((b) => b.start < end && b.end > start);
  const busy = new Set(overlapping.filter((b) => isArtisan(b.stylist)).map((b) => b.stylist));
  const unassigned = overlapping.filter((b) => !isArtisan(b.stylist)).length;
  const free = artisanIds.filter((id) => !busy.has(id));
  const room = free.length > unassigned;
  const clashes = isArtisan(stylist)
    ? overlapping.filter((b) => b.stylist === stylist)
    : [];
  return {
    ok: clashes.length === 0 && room,
    clashes,
    full: clashes.length === 0 && !room,
    free: room ? free : [],
  };
}
