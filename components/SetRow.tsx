"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveSet, toggleSet } from "@/lib/actions";
import { cn } from "@/lib/utils";
import type { MenuSet } from "@/lib/types";

export default function SetRow({ set }: { set?: MenuSet }) {
  const [state, action, pending] = useActionState(saveSet.bind(null, set?.id ?? null), undefined);
  useEffect(() => {
    if (state && !state.error) toast.success(set ? "Zapisano zestaw" : "Dodano zestaw");
    if (state?.error) toast.error(state.error);
  }, [state, set]);

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <Input name="name" placeholder="Nazwa zestawu" defaultValue={set?.name} required className={cn("min-w-40 flex-1", set && !set.active && "opacity-50")} />
      <Input name="price" placeholder="Cena" inputMode="decimal" defaultValue={set?.price} required className="w-24" />
      <span className="text-sm text-muted-foreground">zł</span>
      <Button disabled={pending}>{set ? "Zapisz" : "Dodaj"}</Button>
      {set && (
        <Button type="button" variant="outline" onClick={() => toggleSet(set.id, !set.active)}>
          {set.active ? "Ukryj" : "Przywróć"}
        </Button>
      )}
    </form>
  );
}
