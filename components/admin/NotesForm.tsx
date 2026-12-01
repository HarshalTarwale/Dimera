"use client";

import { startTransition, useActionState } from "react";
import { saveNotesAction } from "@/app/admin/actions";

export default function NotesForm({
  id,
  notes,
}: {
  id: string;
  notes: string | null;
}) {
  const [state, save, pending] = useActionState(
    saveNotesAction.bind(null, id),
    {},
  );

  return (
    <form
      method="post"
      className="adm-form"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => save(data));
      }}
    >
      <label className="adm-field">
        <span>Only the salon can see these</span>
        <textarea
          name="admin_notes"
          rows={4}
          maxLength={2000}
          defaultValue={notes ?? ""}
          placeholder="Colour formula, preferences, deposit taken…"
        />
      </label>
      {state.error && (
        <p role="alert" className="adm-alert adm-alert-error">
          {state.error}
        </p>
      )}
      <div className="adm-actions">
        <button type="submit" disabled={pending} className="adm-btn">
          {pending ? "Saving…" : "Save notes"}
        </button>
        {state.ok && !pending && (
          <span role="status" className="adm-muted">
            Saved
          </span>
        )}
      </div>
    </form>
  );
}
