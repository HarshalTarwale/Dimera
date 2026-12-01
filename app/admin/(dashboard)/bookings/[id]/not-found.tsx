import Link from "next/link";

export default function BookingNotFound() {
  return (
    <>
      <h1 className="adm-title">Booking not found</h1>
      <p className="adm-muted">It may have been deleted.</p>
      <Link href="/admin/bookings" className="adm-btn">
        All bookings
      </Link>
    </>
  );
}
