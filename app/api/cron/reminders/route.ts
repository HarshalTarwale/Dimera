import { createHmac, timingSafeEqual } from "node:crypto";
import { emailConfigured } from "@/lib/email/send";
import { sendDueReminders } from "@/lib/email/reminders";

const same = (a: string, b: string) => {
  const key = "reminders";
  return timingSafeEqual(
    createHmac("sha256", key).update(a).digest(),
    createHmac("sha256", key).update(b).digest(),
  );
};

/** Time for about 40 reminders; any left over are sent by the next run. */
export const maxDuration = 60;

/** Called once a day by Vercel Cron (see vercel.json) with the CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const header = request.headers.get("authorization") ?? "";
  if (secret.length < 16 || !same(header, `Bearer ${secret}`))
    return new Response("Unauthorized", { status: 401 });

  if (!emailConfigured())
    return Response.json({ error: "Email is not set up." }, { status: 503 });

  try {
    return Response.json(await sendDueReminders());
  } catch (error) {
    console.error("[reminders] run failed", error);
    return Response.json({ error: "The run failed." }, { status: 500 });
  }
}
