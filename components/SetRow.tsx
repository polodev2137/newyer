"use client";

import { useActionState } from "react";
import { saveSet, toggleSet } from "@/lib/actions";
import type { MenuSet } from "@/lib/types";

export default function SetRow({ set }: { set?: MenuSet }) {
  const [state, action, pending] = useActionState(saveSet.bind(null, set?.id ?? null), undefined);
  return (
    <div className="space-y-1">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input name="name" placeholder="Nazwa zestawu" defaultValue={set?.name} required className={`input !w-auto flex-1 min-w-40 ${set && !set.active ? "opacity-50" : ""}`} />
        <input name="price" placeholder="Cena" inputMode="decimal" defaultValue={set?.price} required className="input !w-28" />
        <span className="text-sm text-stone-500">zł</span>
        <button className="btn" disabled={pending}>{set ? "Zapisz" : "Dodaj"}</button>
        {set && (
          <button type="button" className="btn-ghost" onClick={() => toggleSet(set.id, !set.active)}>
            {set.active ? "Ukryj" : "Przywróć"}
          </button>
        )}
      </form>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
    </div>
  );
}
