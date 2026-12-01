import "server-only";
import { bookingColumns, getSql } from "@/lib/db";
import type { Booking } from "@/lib/bookings";
import { addDays, salonNow, salonToday } from "@/lib/time";
import { emailCustomer } from "./notify";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Reminds customers of confirmed appointments tomorrow, and of any today that
 * are still ahead (bookings confirmed after yesterday's run, or one that failed).
 * Each booking is claimed before it is sent, so two runs can't both email it.
 */
export async function sendDueReminders() {
  const sql = getSql();
  const today = salonToday();
  const claimed = (await sql`
    UPDATE reservations SET reminder_sent_at = now()
    WHERE status = 'confirmed' AND email IS NOT NULL AND reminder_sent_at IS NULL
      AND (
        appointment_date = ${addDays(today, 1)}::date
        OR (appointment_date = ${today}::date AND appointment_time > ${salonNow()})
      )
    RETURNING ${bookingColumns(sql)}`) as Booking[];

  let sent = 0;
  let failed = 0;
  for (const [i, booking] of claimed.entries()) {
    // The email service allows two sends a second.
    if (i > 0) await sleep(600);
    const problem = await emailCustomer(booking, "reminder");
    if (problem) {
      failed++;
      // Released, so the next run tries again.
      await sql`UPDATE reservations SET reminder_sent_at = NULL WHERE id = ${booking.id}::uuid`;
    } else {
      sent++;
    }
  }
  return { due: claimed.length, sent, failed };
}
