"use client";

import { DatabaseZapIcon, Trash2Icon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { clearDemo, seedDemo } from "@/lib/actions";

export default function DemoControls({ demoRooms, demoReservations }: { demoRooms: number; demoReservations: number }) {
  const [pending, start] = useTransition();
  const has = demoRooms + demoReservations > 0;

  const run = (fn: () => Promise<{ error?: string } | undefined>, ok: string) =>
    start(async () => {
      const res = await fn();
      if (res?.error) toast.error(res.error);
      else toast.success(ok);
    });

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {has ? `Aktualnie w bazie: ${demoRooms} sal demo i ${demoReservations} rezerwacji demo.` : "Brak danych demo."}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending}
          onClick={() => {
            const msg = has
              ? "Zastąpić dane demo nowymi, losowymi? Twoje własne sale i rezerwacje zostaną nietknięte."
              : "Dodać 2 losowe sale demo i ok. 70 gości? Twoje własne dane zostaną nietknięte, a dane demo możesz potem usunąć jednym kliknięciem.";
            if (confirm(msg)) run(seedDemo, "Dodano dane demo");
          }}>
          <DatabaseZapIcon /> {has ? "Wylosuj ponownie" : "Zasiej dane demo"}
        </Button>
        {has && (
          <Button variant="outline" disabled={pending} className="text-destructive hover:text-destructive"
            onClick={() => confirm("Usunąć wszystkie dane demo (sale demo, ich stoliki i rezerwacje demo)?") && run(clearDemo, "Usunięto dane demo")}>
            <Trash2Icon /> Usuń dane demo
          </Button>
        )}
      </div>
    </div>
  );
}
