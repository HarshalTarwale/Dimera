import type { NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin/auth";
import { exportBookings, parseFilters } from "@/lib/admin/bookings";
import { assigneeName, serviceName, statusLabels } from "@/lib/bookings";
import { formatTimestamp, salonToday } from "@/lib/time";

/** Quotes a value, and stops spreadsheets from running customer text as a formula. */
function cell(value: string | null) {
  const text = value ?? "";
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  if (!(await isAdmin()))
    return new Response("Please sign in first.", { status: 401 });

  const filters = parseFilters(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const header = [
    "Date",
    "Time",
    "Status",
    "Service",
    "Assigned to",
    "Name",
    "Phone",
    "Email",
    "Customer notes",
    "Private notes",
    "Source",
    "Created",
  ];
  const rows = (await exportBookings(filters)).map((b) => [
    b.appointment_date,
    b.appointment_time,
    statusLabels[b.status] ?? b.status,
    serviceName(b.service),
    assigneeName(b.stylist),
    b.name,
    b.phone,
    b.email,
    b.notes,
    b.admin_notes,
    b.source,
    formatTimestamp(b.created_at),
  ]);
  const csv = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");

  // The leading BOM makes Excel read accented and Arabic names correctly.
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="dimera-bookings-${salonToday()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
