"use client";

import { useMemo, useState } from "react";
import MapView from "@/components/MapView";
import ReservationsView, { type Open } from "@/components/ReservationsView";
import type { MenuItem, MenuSet, Reservation, Room, TableRow } from "@/lib/types";

/** Plan sali (lewo) + lista rezerwacji (prawo) na jednym widoku. */
export default function Dashboard({ reservations, sets, menu, tables, rooms, items }: { reservations: Reservation[]; sets: MenuSet[]; menu: MenuItem[]; tables: TableRow[]; rooms: Room[]; items: TableRow[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState<Open>(null);
  const [roomId, setRoomId] = useState(rooms[0]?.id);

  const selected = reservations.find((r) => r.id === selectedId);
  const highlightIds = useMemo(() => (selected && selected.status !== "cancelled" ? selected.table_ids : []), [selected]);

  function select(id: string | null) {
    setSelectedId(id);
    const r = reservations.find((x) => x.id === id);
    const first = r?.table_ids.map((t) => items.find((i) => i.id === t)).find(Boolean);
    if (first) setRoomId(first.room_id); // przełącz na salę ze stolikiem rezerwacji
  }

  return (
    <div className="relative left-1/2 -my-6 grid w-screen -translate-x-1/2 lg:h-[calc(100dvh-3.5rem)] lg:grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(520px,600px)]">
      <div className="h-[75dvh] min-w-0 lg:h-full">
        <MapView
          key={JSON.stringify(items) + reservations.length}
          rooms={rooms} items={items} reservations={reservations} sets={sets} menu={menu}
          roomId={roomId} onRoomChange={setRoomId} highlightIds={highlightIds} focusReservationId={selectedId} onEdit={(id) => setOpen({ id })}
        />
      </div>
      <div className="min-w-0 px-4 py-6 lg:h-full lg:overflow-y-auto lg:pl-6">
        <ReservationsView reservations={reservations} sets={sets} menu={menu} tables={tables} rooms={rooms} selectedId={selectedId} onSelect={select} embedded open={open} onOpenChange={setOpen} />
      </div>
    </div>
  );
}
