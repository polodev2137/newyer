"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSet, toggleSet } from "@/lib/actions";
import { COURSES, setCourses } from "@/lib/menu";
import { cn } from "@/lib/utils";
import type { MenuSet } from "@/lib/types";

export default function SetRow({ set }: { set?: MenuSet }) {
  const [state, action, pending] = useActionState(saveSet.bind(null, set?.id ?? null), undefined);
  useEffect(() => {
    if (state?.ok) toast.success(set ? "Zapisano zestaw" : "Dodano zestaw");
    if (state?.error) toast.error(state.error);
  }, [state, set]);

  return (
    <form action={action} className={cn("grid gap-2 sm:grid-cols-[1fr_6rem_6rem_2fr_auto] sm:items-end", set && !set.active && "opacity-60")}>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Nazwa</Label>
        <Input name="name" placeholder="np. Zestaw 1" defaultValue={set?.name} required />
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Cena (zł)</Label>
        <Input name="price" placeholder="300" inputMode="decimal" defaultValue={set?.price} required />
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Dla ilu osób</Label>
        <Input name="serves" type="number" min={1} inputMode="numeric" defaultValue={set?.serves ?? 1} required />
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Dania w zestawie</Label>
        <div className="flex flex-wrap gap-x-3 gap-y-1 py-1.5">
          {COURSES.map((c) => (
            <label key={c.key} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" name="courses" value={c.key} defaultChecked={(set ? setCourses(set) : ["starter", "soup", "main", "dessert"]).includes(c.key)} className="size-4 accent-primary" />
              {c.label}
            </label>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <Button disabled={pending}>{set ? "Zapisz" : "Dodaj"}</Button>
        {set && (
          <Button type="button" variant="outline" onClick={() => toggleSet(set.id, !set.active)}>
            {set.active ? "Ukryj" : "Przywróć"}
          </Button>
        )}
      </div>
    </form>
  );
}
