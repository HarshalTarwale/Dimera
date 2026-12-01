import type { Metadata } from "next";
import BookingForm from "@/components/admin/BookingForm";
import { requireAdmin } from "@/lib/admin/auth";
import {
  dateParam,
  firstParam,
  type SearchParams,
} from "@/lib/admin/bookings";
import { stylists } from "@/lib/data";
import { salonToday } from "@/lib/time";

export const metadata: Metadata = { title: "New booking" };

export default async function NewBookingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const stylist = firstParam(params.stylist);

  // The calendar links here with the chosen slot.
  const defaults = {
    date: dateParam(params.date) || salonToday(),
    time: firstParam(params.time).slice(0, 5),
    stylist: stylists.some((s) => s.id === stylist) ? stylist : "any",
  };

  return (
    <>
      <h1 className="adm-title">New booking</h1>
      <BookingForm
        key={JSON.stringify(defaults)}
        booking={null}
        defaults={defaults}
      />
    </>
  );
}
