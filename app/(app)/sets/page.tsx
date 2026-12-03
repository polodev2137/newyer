import SetRow from "@/components/SetRow";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SetsPage() {
  const { sets } = await loadAll();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Zestawy</h1>
        <p className="text-sm text-muted-foreground">Ukryty zestaw znika z nowych rezerwacji, ale zostaje w już istniejących.</p>
      </div>
      <Card>
        <CardContent className="space-y-3">
          {sets.map((s) => <SetRow key={s.id + s.name + s.price + s.active} set={s} />)}
          {sets.length === 0 && <p className="text-sm text-muted-foreground">Brak zestawów.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Nowy zestaw</CardTitle><CardDescription>Nazwa i cena za osobę/zestaw.</CardDescription></CardHeader>
        <CardContent><SetRow /></CardContent>
      </Card>
    </div>
  );
}
