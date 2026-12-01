"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { requireAdmin, signIn, signOut } from "@/lib/admin/auth";
import {
  changeStatus,
  createBooking,
  findClashes,
  getBooking,
  removeBooking,
  saveAdminNotes,
  updateBooking,
  type BookingInput,
} from "@/lib/admin/bookings";
import {
  isStatus,
  nextStatuses,
  serviceName,
  statusLabels,
  stylistName,
  type Booking,
} from "@/lib/bookings";
import { menuItems, stylists } from "@/lib/data";
import { emailCustomer, kindForChange, kindForStatus } from "@/lib/email/notify";
import { formatShortDate, isRealDate, salonToday } from "@/lib/time";

export type ActionResult = {
  ok?: boolean;
  error?: string;
  /** Set when the artisan is already booked; the salon may choose to go ahead. */
  clash?: string;
  /** Something the salon should know even though the change went through. */
  notice?: string;
};

/** What a change reports internally; `id` is the booking to show next. */
type Outcome = ActionResult & { id?: string };

const GONE = "This booking no longer exists. Please refresh the page.";
const FAILED = "That could not be saved. Please try again in a moment.";

/** Runs a change, turning unexpected failures into a message the salon can act on. */
async function attempt(work: () => Promise<Outcome>): Promise<Outcome> {
  try {
    return await work();
  } catch (error) {
    unstable_rethrow(error);
    console.error("[admin] action failed", error);
    return { error: FAILED };
  }
}

const refreshAdmin = () => revalidatePath("/admin", "layout");

async function clashMessage(
  slot: Pick<Booking, "stylist" | "appointment_date" | "appointment_time">,
  id: string | null,
) {
  const [clash] = await findClashes(slot, id);
  return clash
    ? `${stylistName(slot.stylist)} already has a confirmed booking at ${slot.appointment_time} on ${formatShortDate(slot.appointment_date)} (${clash.name}, ${serviceName(clash.service)}).`
    : null;
}

// ---------- Sign in / out ----------

export async function loginAction(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const password = form.get("password");
  if (typeof password !== "string" || !password || password.length > 500)
    return { error: "Please enter the password." };

  const result = await attempt(async () => ({
    error: (await signIn(password)) ?? undefined,
  }));
  if (result.error === FAILED)
    return { error: "Sign-in is unavailable right now. Please try again." };
  if (result.error) return result;
  redirect("/admin");
}

export async function logoutAction() {
  await signOut();
  redirect("/admin/login");
}

// ---------- Bookings ----------

export async function setStatusAction(
  id: string,
  from: string,
  to: string,
  force: boolean,
): Promise<ActionResult> {
  await requireAdmin();
  if (!isStatus(from) || !isStatus(to)) return { error: "Unknown status." };

  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    if (!booking) return { error: GONE };
    if (booking.status !== from)
      return {
        error: `This booking is now "${statusLabels[booking.status]}". The page has been refreshed.`,
      };
    if (!nextStatuses(from, booking.appointment_date, salonToday()).includes(to))
      return { error: "That change isn't possible for this booking." };
    if (to === "confirmed" && force !== true) {
      const clash = await clashMessage(booking, booking.id);
      if (clash) return { clash };
    }
    const changed = await changeStatus(
      booking.id,
      from,
      to,
      `${statusLabels[from]} → ${statusLabels[to]}`,
    );
    if (!changed)
      return { error: "This booking was just changed elsewhere. Please check it again." };
    const kind = kindForChange(from, to);
    const problem = kind
      ? await emailCustomer({ ...booking, status: to }, kind)
      : null;
    return problem
      ? { ok: true, notice: `Saved, but the customer was not emailed: ${problem}.` }
      : { ok: true };
  });

  if (!result.clash) refreshAdmin();
  return result;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readBooking(
  form: FormData,
  current: Booking | null,
): BookingInput | { error: string } {
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const input: BookingInput = {
    service: text("service"),
    stylist: text("stylist"),
    appointment_date: text("appointment_date"),
    appointment_time: text("appointment_time"),
    name: text("name"),
    email: text("email") || null,
    phone: text("phone"),
    notes: text("notes") || null,
  };

  // A service or artisan since removed from the site may stay on its booking.
  if (
    input.service !== current?.service &&
    !menuItems.some((s) => s.id === input.service)
  )
    return { error: "Please choose a service." };
  if (
    input.stylist !== current?.stylist &&
    !stylists.some((s) => s.id === input.stylist)
  )
    return { error: "Please choose an artisan." };
  // Past dates are allowed so the salon can record walk-ins afterwards.
  if (
    !isRealDate(input.appointment_date) ||
    input.appointment_date < "2000-01-01" ||
    input.appointment_date > "2100-12-31"
  )
    return { error: "Please choose a valid date." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.appointment_time))
    return { error: "Please choose a valid time." };
  if (!input.name || input.name.length > 100)
    return { error: "Please enter the customer's name." };
  if (input.phone.length > 40 || input.phone.replace(/\D/g, "").length < 7)
    return { error: "Please enter a valid phone number." };
  if (input.email && (input.email.length > 254 || !emailPattern.test(input.email)))
    return { error: "Please enter a valid email, or leave it empty." };
  if ((input.notes?.length ?? 0) > 1000) return { error: "Notes are too long." };
  return input;
}

/** A readable summary of an edit for the booking's history. */
function describeChanges(before: Booking, after: BookingInput) {
  const slot = (b: BookingInput) =>
    `${formatShortDate(b.appointment_date)} ${b.appointment_time}`;
  const changes: string[] = [];
  if (slot(before) !== slot(after))
    changes.push(`Rescheduled: ${slot(before)} → ${slot(after)}`);
  if (before.stylist !== after.stylist)
    changes.push(
      `Artisan: ${stylistName(before.stylist)} → ${stylistName(after.stylist)}`,
    );
  if (before.service !== after.service)
    changes.push(
      `Service: ${serviceName(before.service)} → ${serviceName(after.service)}`,
    );
  if (
    before.name !== after.name ||
    before.email !== after.email ||
    before.phone !== after.phone
  )
    changes.push("Customer details updated");
  if (before.notes !== after.notes) changes.push("Customer notes updated");
  return changes.join(" · ");
}

/** Creates a booking when `id` is null, otherwise edits that booking. */
export async function saveBookingAction(
  id: string | null,
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const result = await attempt(async () => {
    const current = id === null ? null : await getBooking(String(id));
    if (id !== null && !current) return { error: GONE };

    const input = readBooking(form, current);
    if ("error" in input) return input;

    const newStatus = form.get("status") === "pending" ? "pending" : "confirmed";
    const status = current?.status ?? newStatus;
    const slotChanged =
      !current ||
      current.stylist !== input.stylist ||
      current.appointment_date !== input.appointment_date ||
      current.appointment_time !== input.appointment_time;
    if (status === "confirmed" && slotChanged && form.get("force") !== "yes") {
      const clash = await clashMessage(input, current?.id ?? null);
      if (clash) return { clash };
    }

    if (!current) {
      const message = `Added by the salon as "${statusLabels[newStatus]}"`;
      const created = await createBooking(input, newStatus, message);
      // A booking made for the customer by phone is confirmed: tell them in writing.
      if (newStatus === "confirmed") {
        const booking = await getBooking(created);
        if (booking) await emailCustomer(booking, "confirmed");
      }
      return { id: created };
    }
    const message = describeChanges(current, input);
    if (message && !(await updateBooking(current.id, input, message)))
      return { error: GONE };
    const moved =
      current.appointment_date !== input.appointment_date ||
      current.appointment_time !== input.appointment_time ||
      current.stylist !== input.stylist ||
      current.service !== input.service;
    if (current.status === "confirmed" && moved) {
      const booking = await getBooking(current.id);
      if (booking) await emailCustomer(booking, "rescheduled");
    }
    return { id: current.id };
  });

  if (!result.id) return result;
  refreshAdmin();
  redirect(`/admin/bookings/${result.id}`);
}

export async function saveNotesAction(
  id: string,
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const value = form.get("admin_notes");
  const notes = typeof value === "string" ? value.trim() : "";
  if (notes.length > 2000) return { error: "Notes are too long." };

  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    return booking && (await saveAdminNotes(booking.id, notes || null))
      ? { ok: true }
      : { error: GONE };
  });
  refreshAdmin();
  return result;
}

export async function deleteBookingAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    if (!booking) return { error: GONE };
    return (await removeBooking(booking.id))
      ? { ok: true }
      : { error: "Only declined or cancelled bookings can be deleted." };
  });
  if (!result.ok) return result;
  refreshAdmin();
  redirect("/admin/bookings");
}

/** Sends the customer the email that matches where their booking stands now. */
export async function resendEmailAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    if (!booking) return { error: GONE };
    const kind = kindForStatus(booking.status);
    if (!kind) return { error: "There is no email for this status." };
    const problem = await emailCustomer(booking, kind);
    return problem
      ? { error: `The customer was not emailed: ${problem}.` }
      : { ok: true };
  });
  refreshAdmin();
  return result;
}
