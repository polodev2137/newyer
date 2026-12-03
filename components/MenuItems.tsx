"use client";

import { EyeIcon, EyeOffIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { deleteMenuItem, saveMenuItem, toggleMenuItem } from "@/lib/actions";
import { COURSES } from "@/lib/menu";
import { cn } from "@/lib/utils";
import type { Course, MenuItem, MenuSet } from "@/lib/types";

export default function MenuItems({ menu, sets }: { menu: MenuItem[]; sets: MenuSet[] }) {
  const [owner, setOwner] = useState<string | null>(null);
  const mine = menu.filter((m) => m.set_id === owner);
  const current = sets.find((s) => s.id === owner);
  const inherits = owner ? sets.filter((s) => (s.menu_from ?? []).includes(owner)).map((s) => s.name) : [];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Karta dań</CardTitle>
        <CardDescription>Pozycje, spośród których wybierasz w rezerwacji (np. zupy i desery wspólne dla zestawów 1, 2 i sharing). Wybrane pozycje można ukryć; usunąć tylko nieużywane.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {[{ id: null as string | null, name: "Wspólne" }, ...sets].map((s) => (
            <button key={s.id ?? "all"} type="button" onClick={() => setOwner(s.id)}
              className={cn("rounded-full border px-3 py-1 text-sm transition-colors", owner === s.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {s.name}<span className="ml-1 opacity-60">{menu.filter((m) => m.set_id === s.id).length}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {owner === null ? "Pozycje wspólne są dostępne we wszystkich zestawach." : `Pozycje zestawu „${current?.name}” – dostępne w tym zestawie${inherits.length ? ` i w: ${inherits.join(", ")}` : ""}.`}
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          {COURSES.map((c) => <Column key={c.key + owner} course={c.key} title={c.plural} owner={owner} items={mine.filter((m) => m.course === c.key)} />)}
        </div>
      </CardContent>
    </Card>
  );
}

function Column({ course, title, owner, items }: { course: Course; title: string; owner: string | null; items: MenuItem[] }) {
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string } | void>, ok?: string) =>
    start(async () => {
      const r = await fn();
      if (r && "error" in r && r.error) toast.error(r.error);
      else if (ok) toast.success(ok);
    });

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="space-y-1">
        {items.map((m) => (
          <li key={m.id} className={cn("flex items-center gap-1", !m.active && "opacity-50")}>
            <Input defaultValue={m.name} className="h-8" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== m.name) run(() => saveMenuItem(m.id, course, v), "Zapisano"); }} />
            <Button type="button" variant="ghost" size="icon-sm" title={m.active ? "Ukryj" : "Przywróć"} onClick={() => run(() => toggleMenuItem(m.id, !m.active))}>
              {m.active ? <EyeIcon /> : <EyeOffIcon />}
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" title="Usuń" className="text-destructive hover:text-destructive" onClick={() => { if (confirm(`Usunąć „${m.name}”?`)) run(() => deleteMenuItem(m.id), "Usunięto"); }}>
              <Trash2Icon />
            </Button>
          </li>
        ))}
        {items.length === 0 && <li className="text-sm text-muted-foreground">Brak pozycji.</li>}
      </ul>
      <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await saveMenuItem(null, course, name, owner); if (!r.error) setName(""); return r; }); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nowa pozycja…" className="h-8" />
        <Button size="sm" disabled={pending || !name.trim()}><PlusIcon /> Dodaj</Button>
      </form>
    </div>
  );
}
