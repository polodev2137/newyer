import SetRow from "@/components/SetRow";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SetsPage() {
  const { sets } = await loadAll();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Zestawy</h1>
      <p className="text-sm text-stone-500">Ukryty zestaw znika z nowych rezerwacji, ale zostaje w już istniejących.</p>
      <div className="card space-y-3">
        {sets.map((s) => <SetRow key={s.id + s.name + s.price + s.active} set={s} />)}
      </div>
      <div className="card space-y-2">
        <h2 className="font-medium">Nowy zestaw</h2>
        <SetRow />
      </div>
    </div>
  );
}
