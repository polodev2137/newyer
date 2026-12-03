"use client";

import { useRouter } from "next/navigation";
import ReservationForm from "@/components/ReservationForm";
import { Card } from "@/components/ui/card";
import type { MenuItem, MenuSet, Reservation, Room, TableRow } from "@/lib/types";

/** Pełnostronicowy formularz (linki z mapy). Na liście używany jest panel boczny. */
export default function FormPage(props: { reservation?: Reservation; sets: MenuSet[]; menu: MenuItem[]; tables: TableRow[]; rooms: Room[]; takenBy: Record<string, string> }) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-4 text-xl font-semibold tracking-tight">{props.reservation ? "Edycja rezerwacji" : "Nowa rezerwacja"}</h1>
      <Card className="py-4">
        <ReservationForm {...props} onDone={() => { router.push("/"); router.refresh(); }} />
      </Card>
    </div>
  );
}
