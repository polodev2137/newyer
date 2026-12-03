import DemoControls from "@/components/DemoControls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { rooms, reservations } = await loadAll();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">Ustawienia</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dane demo</CardTitle>
          <CardDescription>
            Losowy układ dwóch sal (stoliki 2- i 4-osobowe, stoły łączone na 6–16 osób, bar, scena) i ok. 70 gości z różnymi godzinami,
            statusami, zestawami i zadatkami – dopasowanych do stolików. Do testów i pokazu; dane demo są oznaczone i można je usunąć.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DemoControls demoRooms={rooms.filter((r) => r.demo).length} demoReservations={reservations.filter((r) => r.demo).length} />
        </CardContent>
      </Card>
    </div>
  );
}
