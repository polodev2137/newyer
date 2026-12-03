import ReservationForm from "@/components/ReservationForm";
import { loadAll } from "@/lib/data";

export default async function NewReservation() {
  const { tables, sets, reservations } = await loadAll();
  const takenBy: Record<string, string> = {};
  for (const r of reservations) if (r.status !== "cancelled") for (const t of r.table_ids) takenBy[t] = r.guest_name;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-semibold">Nowa rezerwacja</h1>
      <ReservationForm sets={sets} tables={tables} takenBy={takenBy} />
    </div>
  );
}
