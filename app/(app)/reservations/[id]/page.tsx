import { notFound } from "next/navigation";
import ReservationForm from "@/components/ReservationForm";
import { loadAll } from "@/lib/data";

export default async function EditReservation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { tables, sets, reservations } = await loadAll();
  const reservation = reservations.find((r) => r.id === id);
  if (!reservation) notFound();
  const takenBy: Record<string, string> = {};
  for (const r of reservations) if (r.id !== id && r.status !== "cancelled") for (const t of r.table_ids) takenBy[t] = r.guest_name;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-semibold">Edycja rezerwacji</h1>
      <ReservationForm key={reservation.id + reservation.created_at} reservation={reservation} sets={sets} tables={tables} takenBy={takenBy} />
    </div>
  );
}
