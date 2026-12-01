"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Picks up new requests every minute, and on returning to the tab. */
export default function AutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    // Hidden tabs stay quiet so an idle database can go to sleep.
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  return null;
}
