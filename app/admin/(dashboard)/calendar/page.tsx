import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import {
  dateParam,
  getDiary,
  type SearchParams,
} from "@/lib/admin/bookings";
import { serviceName, statusLabels, stylistName } from "@/lib/bookings";
import { stylists, timeSlots } from "@/lib/data";
import { addDays, formatDate, formatShortDate, salonToday } from "@/lib/time";

export const metadata: Metadata = { title: "Calendar" };

/** The Monday of the week containing `date`. */
function weekStart(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const today = salonToday();
  const date = dateParam((await searchParams).date) || today;
  const monday = weekStart(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  const week = await getDiary(days[0], days[6]);
  const bookings = week.filter((b) => b.appointment_date === date);

  // Also show times and artisans that aren't on the website's current lists.
  const times = [
    ...new Set([...timeSlots, ...bookings.map((b) => b.appointment_time)]),
  ].sort();
  const columns = [
    ...new Set([
      ...stylists.map((s) => s.id),
      ...bookings.map((b) => b.stylist),
    ]),
  ];

  const link = (d: string) => `/admin/calendar?date=${d}`;

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">{formatDate(date)}</h1>
        <div className="adm-actions">
          <Link href={link(addDays(date, -7))} className="adm-btn">
            Previous week
          </Link>
          <Link href="/admin/calendar" className="adm-btn">
            Today
          </Link>
          <Link href={link(addDays(date, 7))} className="adm-btn">
            Next week
          </Link>
          <Form key={date} action="/admin/calendar" className="adm-actions">
            <input
              type="date"
              name="date"
              aria-label="Go to date"
              defaultValue={date}
              className="adm-input"
            />
            <button type="submit" className="adm-btn">
              Go
            </button>
          </Form>
        </div>
      </div>

      <nav aria-label="Days of the week" className="adm-week">
        {days.map((day) => {
          const count = week.filter((b) => b.appointment_date === day).length;
          const [weekday, number, month] = formatShortDate(day).split(" ");
          return (
            <Link
              key={day}
              href={link(day)}
              aria-current={day === date ? "date" : undefined}
              className={`adm-day ${day === today ? "adm-day-today" : ""}`}
            >
              <span>{weekday}</span>
              <strong>
                {number} {month}
              </strong>
              <span>
                {count} {count === 1 ? "booking" : "bookings"}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="adm-table-wrap">
        <table className="adm-diary">
          <caption className="sr-only">
            Bookings by time and artisan on {formatDate(date)}
          </caption>
          <thead>
            <tr>
              <th scope="col">Time</th>
              {columns.map((id) => (
                <th key={id} scope="col">
                  {id === "any" ? "Unassigned" : stylistName(id)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {times.map((time) => (
              <tr key={time}>
                <th scope="row">{time}</th>
                {columns.map((id) => (
                  <td key={id}>
                    {bookings
                      .filter(
                        (b) => b.appointment_time === time && b.stylist === id,
                      )
                      .map((b) => (
                        <Link
                          key={b.id}
                          href={`/admin/bookings/${b.id}`}
                          className={`adm-slot adm-badge-${b.status}`}
                        >
                          <strong>{b.name}</strong>
                          <span>{serviceName(b.service)}</span>
                          <span>{statusLabels[b.status]}</span>
                        </Link>
                      ))}
                    <Link
                      href={`/admin/bookings/new?${new URLSearchParams({ date, time, stylist: id })}`}
                      aria-label={`Add a booking at ${time}, ${id === "any" ? "unassigned" : stylistName(id)}`}
                      className="adm-add"
                    >
                      +
                    </Link>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="adm-muted">
        Each booking appears at its start time. Treatment lengths aren&rsquo;t
        recorded yet, so check that a longer visit doesn&rsquo;t run into the
        next one.
      </p>
    </>
  );
}
