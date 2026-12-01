"use client";

import { useState, useTransition } from "react";
import { resendEmailAction, type ActionResult } from "@/app/admin/actions";

export default function ResendEmailButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>({});

  const send = () => {
    setResult({});
    startTransition(async () => {
      try {
        const next = await resendEmailAction(id);
        startTransition(() => setResult(next));
      } catch {
        startTransition(() =>
          setResult({ error: "Could not reach the server. Try again." }),
        );
      }
    });
  };

  return (
    <>
      <button type="button" disabled={pending} onClick={send} className="adm-btn">
        {pending ? "Sending…" : "Email them again"}
      </button>
      {result.ok && (
        <span role="status" className="adm-muted">
          Email sent
        </span>
      )}
      {result.error && (
        <p role="alert" className="adm-alert adm-alert-error">
          {result.error}
        </p>
      )}
    </>
  );
}
