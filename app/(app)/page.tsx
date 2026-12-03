import ReservationsView from "@/components/ReservationsView";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { reservations, sets, menu, tables, rooms } = await loadAll();
  return <ReservationsView reservations={reservations} sets={sets} menu={menu} tables={tables} rooms={rooms} />;
}
