import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/LoginForm";
import { isAdmin, isAuthConfigured } from "@/lib/admin/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");

  return (
    <main className="adm-center">
      <div className="adm-card">
        <p className="adm-wordmark">Dimera</p>
        <h1 className="adm-title">Salon sign in</h1>
        {isAuthConfigured() ? (
          <LoginForm />
        ) : (
          <p className="adm-alert adm-alert-warn">
            Sign-in is not set up yet. Set ADMIN_PASSWORD (12+ characters) and
            SESSION_SECRET (32+ characters), then restart the site.
          </p>
        )}
      </div>
    </main>
  );
}
