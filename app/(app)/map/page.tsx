import MapView from "@/components/MapView";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const { tables, reservations } = await loadAll();
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Mapa sali</h1>
      {/* key: po odświeżeniu danych z serwera zresetuj stan klienta */}
      <MapView key={JSON.stringify(tables) + reservations.length} initialTables={tables} reservations={reservations} />
    </div>
  );
}
