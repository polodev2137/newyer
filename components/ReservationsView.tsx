"use client";

import { AlertTriangleIcon, CheckIcon, PencilIcon, PlusIcon, PrinterIcon, SearchIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import ReservationForm from "@/components/ReservationForm";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { setStatus } from "@/lib/actions";
import { TIME_SLOTS } from "@/lib/config";
import { pln } from "@/lib/util";
import { cn } from "@/lib/utils";
import type { MenuItem, MenuSet, Reservation, Room, Status, TableRow as Tbl } from "@/lib/types";

export type Open = { id: string } | "new" | null;

const FILTERS: { value: "" | Status; label: string }[] = [
  { value: "", label: "Wszystkie" },
  { value: "pending", label: "Oczekujące" },
  { value: "confirmed", label: "Potwierdzone" },
  { value: "cancelled", label: "Anulowane" },
];

export default function ReservationsView({ reservations, sets, menu, tables, rooms, selectedId, onSelect, embedded, open: openProp, onOpenChange }: { reservations: Reservation[]; sets: MenuSet[]; menu: MenuItem[]; tables: Tbl[]; rooms: Room[]; selectedId?: string | null; onSelect?: (id: string | null) => void; embedded?: boolean; open?: Open; onOpenChange?: (o: Open) => void }) {
  const [q, setQ] = useState("");
  const [time, setTime] = useState("");
  const [status, setStatusFilter] = useState<"" | Status>("");
  const [openLocal, setOpenLocal] = useState<Open>(null);
  const open = openProp !== undefined ? openProp : openLocal;
  const setOpen = useCallback((o: Open) => { setOpenLocal(o); onOpenChange?.(o); }, [onOpenChange]);
  const [, startTransition] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const setName = useMemo(() => new Map(sets.map((s) => [s.id, s.name])), [sets]);
  const servesOf = useMemo(() => new Map(sets.map((s) => [s.id, s.serves])), [sets]);
  const coverage = (r: Reservation) => r.sets.reduce((n, s) => n + s.qty * (servesOf.get(s.set_id) ?? 1), 0);
  const tableLabel = useMemo(() => new Map(tables.map((t) => [t.id, t.label])), [tables]);


  const needle = q.trim().toLowerCase();
  const rows = reservations.filter(
    (r) =>
      (!time || r.time === time) &&
      (!status || r.status === status) &&
      (!needle || [r.guest_name, r.phone, r.email ?? ""].some((f) => f.toLowerCase().includes(needle))),
  );

  const current = open && open !== "new" ? reservations.find((r) => r.id === open.id) : undefined;
  const takenBy = useMemo(() => {
    const m: Record<string, string> = {};
    for (const r of reservations)
      if (r.status !== "cancelled" && !(current && r.id === current.id)) for (const t of r.table_ids) m[t] = r.guest_name;
    return m;
  }, [reservations, current]);

  const close = useCallback(() => setOpen(null), [setOpen]);

  function quick(id: string, s: Status) {
    startTransition(async () => {
      await setStatus(id, s);
      toast.success(s === "confirmed" ? "Potwierdzono" : "Zmieniono status");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56 sm:max-w-sm">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj: nazwisko, telefon…" className="pl-8 pr-12" />
          <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 text-[10px] text-muted-foreground sm:block">⌘K</kbd>
        </div>
        <NativeSelect value={time} onChange={(e) => setTime(e.target.value)} className="w-auto">
          <option value="">Każda godzina</option>
          {TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}
        </NativeSelect>
        <div className="ml-auto flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline"><PrinterIcon /> <span className="hidden sm:inline">Druk / eksport</span></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild><a href="/print?part=list">Drukuj listę (A4)</a></DropdownMenuItem>
              <DropdownMenuItem asChild><a href="/print?part=map">Drukuj mapę sali (A4)</a></DropdownMenuItem>
              <DropdownMenuItem asChild><a href="/print?part=all">Lista + mapa</a></DropdownMenuItem>
              <DropdownMenuItem asChild><a href="/export" download>Pobierz CSV (Excel)</a></DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button onClick={() => setOpen("new")}><PlusIcon /> Nowa</Button>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto">
        {FILTERS.map((f) => (
          <button key={f.value} onClick={() => setStatusFilter(f.value)}
            className={cn("shrink-0 rounded-md px-3 py-1 text-sm transition-colors", status === f.value ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>
            {f.label}
          </button>
        ))}
      </div>

      <Card className={cn("overflow-hidden p-0", embedded && "[&_td]:px-2 [&_th]:px-2")}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Godz.</TableHead>
              <TableHead>Gość</TableHead>
              <TableHead className="w-12 text-right">Os.</TableHead>
              <TableHead className={embedded ? "hidden" : "hidden md:table-cell"}>Zestawy</TableHead>
              <TableHead className={embedded ? "hidden" : "hidden sm:table-cell"}>Zadatek</TableHead>
              <TableHead className={embedded ? undefined : "hidden sm:table-cell"}>Stół</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">Brak rezerwacji.</TableCell></TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={r.id} onClick={() => (onSelect ? onSelect(selectedId === r.id ? null : r.id) : setOpen({ id: r.id }))} data-state={selectedId === r.id ? "selected" : undefined} className={cn("cursor-pointer", r.status === "cancelled" && "opacity-50", selectedId === r.id && "bg-primary/15 hover:bg-primary/20")}>
                <TableCell className="font-medium tabular-nums">{r.time}</TableCell>
                <TableCell>
                  <div className="font-medium">{r.guest_name}</div>
                  <div className="text-xs text-muted-foreground">{r.phone}</div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{r.party_size}</TableCell>
                <TableCell className={cn("max-w-64 text-muted-foreground", embedded ? "hidden" : "hidden md:table-cell")}>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate">{r.sets.map((s) => `${s.qty}× ${setName.get(s.set_id) ?? "?"}`).join(", ") || "—"}</span>
                    {r.status !== "cancelled" && r.sets.length > 0 && coverage(r) !== r.party_size && (
                      <span title={`Zestawy obejmują ${coverage(r)} z ${r.party_size} osób`} className="shrink-0 text-warning">
                        <AlertTriangleIcon className="size-3.5" />
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className={cn("tabular-nums", embedded ? "hidden" : "hidden sm:table-cell")}>{r.deposit ? pln(r.deposit_amount ?? 0) : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className={embedded ? undefined : "hidden sm:table-cell"}>{r.table_ids.map((t) => tableLabel.get(t) ?? "?").join(", ") || <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-1">
                    {onSelect && <Button size="icon-sm" variant="ghost" aria-label="Edytuj" title="Edytuj" onClick={() => setOpen({ id: r.id })}><PencilIcon /></Button>}
                    {r.status === "pending" && (
                      <Button size="icon-sm" variant="ghost" aria-label="Potwierdź" title="Potwierdź" onClick={() => quick(r.id, "confirmed")}><CheckIcon /></Button>
                    )}
                    {r.status !== "cancelled" && (
                      <Button size="icon-sm" variant="ghost" aria-label="Anuluj" title="Anuluj" onClick={() => confirm("Anulować rezerwację?") && quick(r.id, "cancelled")}><XIcon /></Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Sheet open={open !== null} onOpenChange={(v) => !v && close()}>
        <SheetContent className="w-full gap-0 p-0 sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>{open === "new" ? "Nowa rezerwacja" : "Edycja rezerwacji"}</SheetTitle>
            <SheetDescription className="sr-only">Formularz rezerwacji</SheetDescription>
          </SheetHeader>
          {open === "new" && <ReservationForm key="new" sets={sets} menu={menu} tables={tables} rooms={rooms} takenBy={takenBy} onDone={close} />}
          {current && <ReservationForm key={current.id + current.created_at} reservation={current} sets={sets} menu={menu} tables={tables} rooms={rooms} takenBy={takenBy} onDone={close} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}
