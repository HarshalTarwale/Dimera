import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSql } from "@/lib/db";

const COOKIE = "dimera_admin";
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const MAX_ATTEMPTS = 5;

type Secrets = { password: string; secret: string };

/** Null until both values are set and long enough, which keeps sign-in closed. */
function getSecrets(): Secrets | null {
  const password = process.env.ADMIN_PASSWORD ?? "";
  const secret = process.env.SESSION_SECRET ?? "";
  return password.length >= 12 && secret.length >= 32
    ? { password, secret }
    : null;
}

export const isAuthConfigured = () => getSecrets() !== null;

const hmac = (key: string, value: string) =>
  createHmac("sha256", key).update(value).digest();

/** The password is part of the signature, so changing it ends every session. */
const sign = (expires: string, { password, secret }: Secrets) =>
  hmac(secret, `session:${expires}:${password}`);

export async function isAdmin() {
  // Read the cookie first so the page is always rendered per request.
  const token = (await cookies()).get(COOKIE)?.value;
  const secrets = getSecrets();
  if (!token || !secrets) return false;

  const [expires, signature] = token.split(".");
  if (!/^\d+$/.test(expires) || !signature) return false;
  const given = Buffer.from(signature, "base64url");
  const expected = sign(expires, secrets);
  return (
    given.length === expected.length &&
    timingSafeEqual(given, expected) &&
    Number(expires) > Date.now()
  );
}

/** Call in every admin page, query and action; layouts alone don't protect data. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}

/** Checks the password and starts a session. Returns a message when it fails. */
export async function signIn(password: string): Promise<string | null> {
  const secrets = getSecrets();
  if (!secrets) return "Admin sign-in has not been set up yet.";

  // Vercel sets x-forwarded-for itself. Only a keyed hash of the IP is stored.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim();
  const client = hmac(secrets.secret, `client:${ip ?? "unknown"}`).toString(
    "hex",
  );

  const sql = getSql();
  // Record the attempt before checking it, so parallel guesses all count.
  const [, , [{ count }]] = await sql.transaction([
    sql`DELETE FROM admin_login_attempts WHERE created_at < now() - interval '15 minutes'`,
    sql`INSERT INTO admin_login_attempts (client) VALUES (${client})`,
    sql`SELECT count(*)::int AS count FROM admin_login_attempts WHERE client = ${client}`,
  ]);
  if (count > MAX_ATTEMPTS)
    return "Too many attempts. Please wait 15 minutes and try again.";

  // Hashing first gives both sides equal length for the constant-time compare.
  const matches = timingSafeEqual(
    hmac(secrets.secret, password),
    hmac(secrets.secret, secrets.password),
  );
  if (!matches) return "That password is not correct.";

  await sql`DELETE FROM admin_login_attempts WHERE client = ${client}`;

  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  const signature = sign(expires, secrets).toString("base64url");
  (await cookies()).set(COOKIE, `${expires}.${signature}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    maxAge: SESSION_SECONDS,
  });
  return null;
}

export async function signOut() {
  (await cookies()).delete({ name: COOKIE, path: "/admin" });
}
