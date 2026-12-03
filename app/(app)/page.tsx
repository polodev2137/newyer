import Dashboard from "@/components/Dashboard";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { reservations, sets, menu, tables, rooms, items } = await loadAll();
  return <Dashboard reservations={reservations} sets={sets} menu={menu} tables={tables} rooms={rooms} items={items} />;
}
