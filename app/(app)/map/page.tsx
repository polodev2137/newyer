import MapView from "@/components/MapView";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const { rooms, items, reservations, sets, menu } = await loadAll();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">Mapa sali</h1>
      <MapView key={JSON.stringify(items) + reservations.length} rooms={rooms} items={items} reservations={reservations} sets={sets} menu={menu} />
    </div>
  );
}
