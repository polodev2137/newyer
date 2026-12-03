import MenuItems from "@/components/MenuItems";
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
          Ukryty zestaw znika z nowych rezerwacji, ale zostaje w już istniejących. „Dla ilu osób” to liczba gości objętych jedną sztuką
          (zestaw 1 i 2 = 1, sharing plate = 2 lub 4) – dzięki temu aplikacja sprawdza, czy zestawy pokrywają wszystkich gości. W „Dania w zestawie” zaznacz, co dostaje gość; konkretne zupy i desery dodajesz niżej w karcie dań – osobno dla każdego zestawu (albo wspólne).
        </p>
      </div>
      <Card>
        <CardContent className="space-y-3">
          {sets.map((s) => <SetRow key={s.id + s.name + s.price + s.active + (s.menu_from ?? []).join()} set={s} others={sets} />)}
          {sets.length === 0 && <p className="text-sm text-muted-foreground">Brak zestawów.</p>}
        </CardContent>
      </Card>
      <MenuItems menu={menu} sets={sets} />
      <Card>
        <CardHeader><CardTitle className="text-base">Nowy zestaw</CardTitle><CardDescription>Cena dotyczy jednej sztuki zestawu.</CardDescription></CardHeader>
        <CardContent><SetRow others={sets} /></CardContent>
      </Card>
    </div>
  );
}
