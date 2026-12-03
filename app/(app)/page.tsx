import ReservationsView from "@/components/ReservationsView";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { reservations, sets, tables, rooms } = await loadAll();
  return <ReservationsView reservations={reservations} sets={sets} tables={tables} rooms={rooms} />;
}
