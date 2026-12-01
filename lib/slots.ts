import "server-only";
import { getSql } from "@/lib/db";
import {
  artisanIds,
  checkSlot,
  toMinutes,
  type Block,
} from "@/lib/availability";

/** Every booking that holds time on `date`, as blocks. */
export async function dayBlocks(date: string): Promise<Block[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT stylist, appointment_time, duration_min FROM reservations
    WHERE appointment_date = ${date}::date
      AND status IN ('pending', 'confirmed', 'completed')`;
  return rows.map((r) => {
    const start = toMinutes(r.appointment_time as string);
    return { stylist: r.stylist as string, start, end: start + Number(r.duration_min) };
  });
}

export type NewRequest = {
  service: string;
  stylist: string;
  date: string;
  time: string;
  minutes: number;
  name: string;
  email: string;
  phone: string;
  notes: string | null;
};

/**
 * Saves a website request only if the time is still free. The check and the
 * insert are one statement, run after taking a lock for that day, so two
 * customers choosing the same slot at the same moment can't both get it.
 * Returns the new booking's id, or null when the slot was taken.
 */
export async function insertIfFree(r: NewRequest): Promise<string | null> {
  const sql = getSql();
  const ids = artisanIds.join(",");
  const overlap = sql`
    appointment_date = ${r.date}::date
    AND status IN ('pending', 'confirmed', 'completed')
    AND (appointment_date + appointment_time::time)
        < (${r.date}::date + ${r.time}::time + ${r.minutes}::int * interval '1 minute')
    AND (appointment_date + appointment_time::time) + duration_min * interval '1 minute'
        > (${r.date}::date + ${r.time}::time)`;

  // The lock is its own statement so the insert below gets a fresh snapshot
  // that already includes whatever the previous holder committed.
  const [, rows] = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext(${"slots:" + r.date}))`,
    sql`
      INSERT INTO reservations
        (service, stylist, appointment_date, appointment_time, duration_min,
         name, email, phone, notes)
      SELECT ${r.service}, ${r.stylist}, ${r.date}::date, ${r.time}, ${r.minutes}::int,
             ${r.name}, ${r.email}, ${r.phone}, ${r.notes}
      WHERE (
        SELECT
          count(DISTINCT stylist) FILTER (WHERE stylist = ANY(string_to_array(${ids}::text, ',')))
          + count(*) FILTER (WHERE NOT stylist = ANY(string_to_array(${ids}::text, ',')))
        FROM reservations WHERE ${overlap}
      ) < ${artisanIds.length}::int
      AND (
        ${r.stylist}::text = 'any'
        OR NOT EXISTS (SELECT 1 FROM reservations WHERE ${overlap} AND stylist = ${r.stylist}::text)
      )
      RETURNING id`,
  ]);
  return rows.length > 0 ? (rows[0].id as string) : null;
}

/** For each bookable start time on `date`, which artisans could take `minutes`. */
export async function freeArtisansByTime(
  date: string,
  minutes: number,
  times: readonly string[],
  isPast: (time: string) => boolean,
  closes: (time: string) => boolean,
) {
  const blocks = await dayBlocks(date);
  const result: Record<string, string[]> = {};
  for (const time of times) {
    const start = toMinutes(time);
    result[time] =
      isPast(time) || closes(time)
        ? []
        : checkSlot(blocks, "any", start, start + minutes).free;
  }
  return result;
}
