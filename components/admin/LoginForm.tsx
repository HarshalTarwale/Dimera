"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/admin/actions";

export default function LoginForm() {
  const [state, login, pending] = useActionState(loginAction, {});

  return (
    <form action={login} className="adm-form">
      <label className="adm-field">
        <span>Password</span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          maxLength={500}
          required
          autoFocus
        />
      </label>
      {state.error && (
        <p role="alert" className="adm-alert adm-alert-error">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="adm-btn adm-btn-primary">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
