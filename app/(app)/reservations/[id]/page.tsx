import { notFound } from "next/navigation";
import FormPage from "@/components/FormPage";
import { loadAll } from "@/lib/data";

export default async function EditReservation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { tables, sets, menu, reservations, rooms } = await loadAll();
  const reservation = reservations.find((r) => r.id === id);
  if (!reservation) notFound();
  const takenBy: Record<string, string> = {};
  for (const r of reservations) if (r.id !== id && r.status !== "cancelled") for (const t of r.table_ids) takenBy[t] = r.guest_name;
  return <FormPage reservation={reservation} sets={sets} menu={menu} tables={tables} rooms={rooms} takenBy={takenBy} />;
}
