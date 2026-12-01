# Dimera

Website, booking requests and admin dashboard for the Dimera salon (Next.js and
Neon Postgres).

## Setup

1. Run `npm install`.
2. Copy `.env.example` to `.env.local` and fill in every value.
3. Run `npm run db:setup` to create or upgrade the database. It keeps existing
   bookings and is safe to run again.
4. Run `npm run dev`. The site is at http://localhost:3000 and the dashboard is
   at http://localhost:3000/admin.

## Deploying

Add the same variables to the hosting project (e.g. Vercel). Run
`npm run db:setup` against the production database **before** deploying code
that changes `scripts/setup-db.mjs`.

## Admin dashboard

- The salon shares one password, `ADMIN_PASSWORD`. Changing it, or
  `SESSION_SECRET`, signs everyone out. Sessions last 7 days.
- Five failed sign-ins from one address block it for 15 minutes.
- Every query in `lib/admin/bookings.ts` checks the session itself. Keep it that
  way when adding more: layouts alone don't protect data.
- Booking statuses and the allowed moves between them are in `lib/bookings.ts`.

## Emails

Sent through [Resend](https://resend.com), using the settings in `.env.example`.

- **New website booking:** an alert to `ADMIN_NOTIFY_EMAIL` (replying writes to the
  customer) and a "request received" email to the customer.
- **Confirm, decline, cancel or reschedule in the dashboard:** the customer is
  emailed. Undoing a mistake (e.g. completed back to confirmed) sends nothing.
- **Reminder:** `/api/cron/reminders` runs daily at 08:00 Dubai time (see
  `vercel.json`) and emails customers with a confirmed appointment tomorrow, or
  later today. It needs `CRON_SECRET`; Vercel sends it automatically.
- Every email, or failure, is listed in the booking's history. If email is down,
  bookings still save and the dashboard shows a banner.
- Without `RESEND_API_KEY` and `EMAIL_FROM` nothing is sent.
