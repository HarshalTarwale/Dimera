"use client";

import { useState, useTransition } from "react";
import { deleteBookingAction } from "@/app/admin/actions";

export default function DeleteButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const remove = () => {
    if (
      !window.confirm(
        "Permanently delete this booking, its notes and its history? This cannot be undone.",
      )
    )
      return;
    startTransition(async () => {
      // On success the server redirects to the bookings list.
      const result = await deleteBookingAction(id);
      startTransition(() => setError(result?.error));
    });
  };

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={remove}
        className="adm-btn adm-btn-danger"
      >
        {pending ? "Deleting…" : "Delete permanently"}
      </button>
      {error && (
        <p role="alert" className="adm-alert adm-alert-error">
          {error}
        </p>
      )}
    </>
  );
}
