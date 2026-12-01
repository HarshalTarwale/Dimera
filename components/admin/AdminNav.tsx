"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/calendar", label: "Calendar" },
  { href: "/admin/bookings", label: "Bookings" },
  { href: "/admin/customers", label: "Customers" },
];

export default function AdminNav({ pending }: { pending: number }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="adm-nav">
      {links.map(({ href, label }) => {
        const active =
          href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className="adm-nav-link"
          >
            {label}
            {href === "/admin" && pending > 0 && (
              <span className="adm-count">
                {pending}
                <span className="sr-only"> new requests</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
