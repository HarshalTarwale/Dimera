import "server-only";

export type Email = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
};

export type SendResult = { ok: true } | { ok: false; error: string };

/** Email is only sent when both values are set. Booking still works without it. */
export const emailConfigured = () =>
  !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Sends one email through Resend. Never throws: callers decide what a failure means. */
export async function sendEmail(email: Email): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from)
    return {
      ok: false,
      error: "email is not set up (RESEND_API_KEY or EMAIL_FROM is missing)",
    };

  const body = JSON.stringify({
    from,
    to: email.to,
    subject: email.subject,
    html: email.html,
    text: email.text,
    ...(email.replyTo && { reply_to: email.replyTo }),
  });

  // Resend allows 2 requests a second, so one slow retry covers a busy moment.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return { ok: true };
      if (res.status === 429 && attempt === 0) {
        await sleep(1200);
        continue;
      }
      const detail = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      return {
        ok: false,
        error: detail?.message ?? `the email service returned ${res.status}`,
      };
    } catch {
      return { ok: false, error: "the email service could not be reached" };
    }
  }
  return { ok: false, error: "the email service is busy" };
}
