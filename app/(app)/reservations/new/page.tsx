import FormPage from "@/components/FormPage";
import { loadAll } from "@/lib/data";

export default async function NewReservation() {
  const { tables, sets, menu, reservations, rooms } = await loadAll();
  const takenBy: Record<string, string> = {};
  for (const r of reservations) if (r.status !== "cancelled") for (const t of r.table_ids) takenBy[t] = r.guest_name;
  return <FormPage sets={sets} menu={menu} tables={tables} rooms={rooms} takenBy={takenBy} />;
}
