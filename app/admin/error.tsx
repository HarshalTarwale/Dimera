"use client";

import { useEffect } from "react";

export default function AdminError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="adm-center">
      <div className="adm-card">
        <h1 className="adm-title">We couldn&rsquo;t load this page</h1>
        <p className="adm-muted">
          The booking database may be unavailable or not set up yet. If you
          were saving something, it may have been saved: check Bookings before
          entering it again.
        </p>
        <button type="button" onClick={() => retry()} className="adm-btn adm-btn-primary">
          Try again
        </button>
      </div>
    </main>
  );
}
