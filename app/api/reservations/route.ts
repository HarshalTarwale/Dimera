import { after, NextResponse } from "next/server";
import { runsPastClosing } from "@/lib/availability";
import { menuItems, serviceDuration, stylists, timeSlots } from "@/lib/data";
import { notifyNewRequest } from "@/lib/email/notify";
import { insertIfFree } from "@/lib/slots";
import { isPastSlot, isRealDate, salonToday } from "@/lib/time";

type Reservation = {
  service: string;
  stylist: string;
  appointment_date: string;
  appointment_time: string;
  name: string;
  email: string;
  phone: string;
  notes?: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(body: Partial<Reservation>): string | null {
  if (!menuItems.some((s) => s.id === body.service)) return "Please choose a service.";
  if (!stylists.some((s) => s.id === body.stylist)) return "Please choose an artisan.";
  if (!body.appointment_date || !isRealDate(body.appointment_date))
    return "Please choose a valid date.";
  if (body.appointment_date < salonToday())
    return "Please choose a date that is not in the past.";
  if (!body.appointment_time || !timeSlots.includes(body.appointment_time))
    return "Please choose a valid time.";
  if (isPastSlot(body.appointment_date, body.appointment_time))
    return "That time has already passed today. Please choose a later one.";
  if (runsPastClosing(body.appointment_time, serviceDuration(body.service!)))
    return "That treatment would run past closing time. Please choose an earlier time.";
  const name = body.name?.trim();
  if (!name || name.length > 100) return "Please enter your name.";
  if (!body.email || body.email.length > 254 || !emailPattern.test(body.email))
    return "Please enter a valid email.";
  const phone = body.phone?.trim();
  if (!phone || phone.length > 40 || phone.replace(/\D/g, "").length < 7)
    return "Please enter your phone number.";
  if ((body.notes?.length ?? 0) > 1000) return "Notes are too long.";
  return null;
}

export async function POST(request: Request) {
  let body: Partial<Reservation>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const problem = validate(body);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  try {
    const minutes = serviceDuration(body.service!);
    const id = await insertIfFree({
      service: body.service!,
      stylist: body.stylist!,
      date: body.appointment_date!,
      time: body.appointment_time!,
      minutes,
      name: body.name!.trim(),
      email: body.email!,
      phone: body.phone!.trim(),
      notes: body.notes?.trim() || null,
    });
    if (!id)
      return NextResponse.json(
        {
          error:
            body.stylist === "any"
              ? "Sorry, that time has just been taken. Please choose another time."
              : "Sorry, that artisan is no longer free at that time. Please choose another time or artisan.",
          code: "slot_taken",
        },
        { status: 409 },
      );
    // Email after the customer has their answer: a slow mail service must not
    // delay, or fail, a booking that is already saved.
    after(() =>
      notifyNewRequest({
        id,
        created_at: new Date().toISOString(),
        service: body.service!,
        stylist: body.stylist!,
        appointment_date: body.appointment_date!,
        appointment_time: body.appointment_time!,
        name: body.name!.trim(),
        email: body.email!,
        phone: body.phone!.trim(),
        notes: body.notes?.trim() || null,
        admin_notes: null,
        source: "website",
        status: "pending",
        duration_min: minutes,
      }).catch((error) => console.error("[reservation] email step failed", error)),
    );
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (error) {
    console.error("[reservation] could not save", error);
    return NextResponse.json(
      { error: "We couldn't save your reservation. Please try again in a moment." },
      { status: 500 },
    );
  }
}
