import "server-only";
import { bookingColumns, getSql } from "@/lib/db";
import type { Booking } from "@/lib/bookings";
import { addDays, salonNow, salonToday } from "@/lib/time";
import { emailCustomer } from "./notify";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Reminds customers of confirmed appointments tomorrow, and of any today that
 * are still ahead (bookings confirmed after yesterday's run, or one that failed).
 *
 * Each booking is claimed just before its email, never all at once. Two runs
 * can't both email it, a booking cancelled meanwhile is skipped, and if a run
 * is cut short the rest are still waiting for the next one.
 */
export async function sendDueReminders() {
  const sql = getSql();
  const today = salonToday();
  const due = await sql`
    SELECT id FROM reservations
    WHERE status = 'confirmed' AND email IS NOT NULL AND reminder_sent_at IS NULL
      AND (
        appointment_date = ${addDays(today, 1)}::date
        OR (appointment_date = ${today}::date AND appointment_time > ${salonNow()})
      )
    ORDER BY appointment_date, appointment_time`;

  let sent = 0;
  let failed = 0;
  for (const { id } of due) {
    try {
      const [booking] = (await sql`
        UPDATE reservations SET reminder_sent_at = now()
        WHERE id = ${id}::uuid AND status = 'confirmed' AND reminder_sent_at IS NULL
        RETURNING ${bookingColumns(sql)}`) as Booking[];
      if (!booking) continue;

      // The email service allows two sends a second.
      if (sent + failed > 0) await sleep(600);
      if (await emailCustomer(booking, "reminder")) {
        failed++;
        // Released, so the next run tries again.
        await sql`UPDATE reservations SET reminder_sent_at = NULL WHERE id = ${id}::uuid`;
      } else {
        sent++;
      }
    } catch (error) {
      // One booking's trouble must not cost everyone else their reminder.
      console.error("[reminders] could not process", id, error);
    }
  }
  return { due: due.length, sent, failed };
}
