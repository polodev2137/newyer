import SetMenu from "@/components/MenuItems";
import SetRow from "@/components/SetRow";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SetsPage() {
  const { sets, menu } = await loadAll();
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Zestawy</h1>
        <p className="text-sm text-muted-foreground">
          Każdy zestaw ma własne dania i pozycje do wyboru. „Dla ilu osób” to liczba gości objętych jedną sztuką (zestaw 1 i 2 = 1, sharing plate = 2 lub 4).
          Zestaw do dzielenia może pobierać wybrane dania (np. zupę i deser) z zestawów jednoosobowych – zaznacz je przy danym daniu w „Pobierz z”.
          Ukryty zestaw znika z nowych rezerwacji, ale zostaje w już istniejących.
        </p>
      </div>
      {sets.map((s) => (
        <Card key={s.id}>
          <CardContent>
            <SetRow key={s.id + s.name + s.price + s.active + (s.courses ?? []).join()} set={s} />
            <SetMenu key={"m" + s.id + (s.courses ?? []).join()} set={s} sets={sets} menu={menu} />
          </CardContent>
        </Card>
      ))}
      {sets.length === 0 && <p className="text-sm text-muted-foreground">Brak zestawów.</p>}
      <Card>
        <CardHeader><CardTitle className="text-base">Nowy zestaw</CardTitle><CardDescription>Cena dotyczy jednej sztuki zestawu. Dania i pozycje dodasz po zapisaniu.</CardDescription></CardHeader>
        <CardContent><SetRow /></CardContent>
      </Card>
    </div>
  );
}
