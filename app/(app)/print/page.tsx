import Link from "next/link";
import PrintButton from "@/components/PrintButton";
import { buttonVariants } from "@/components/ui/button";
import { EVENT_NAME } from "@/lib/config";
import { loadAll } from "@/lib/data";
import { computeGroups } from "@/lib/layout";
import { kitchenRows } from "@/lib/kitchen";
import { kitchenTotals } from "@/lib/menu";
import { setsText, STATUS_PL, tablesText } from "@/lib/print";
import { pln } from "@/lib/util";
import { cn } from "@/lib/utils";
import type { Reservation, Room, TableRow } from "@/lib/types";

export const dynamic = "force-dynamic";

const TONE = {
  free: { fill: "#ffffff", stroke: "#9ca3af" },
  pending: { fill: "#fef3c7", stroke: "#d97706" },
  taken: { fill: "#dcfce7", stroke: "#16a34a" },
  blocked: { fill: "#e5e7eb", stroke: "#6b7280" },
} as const;

export default async function PrintPage({ searchParams }: { searchParams: Promise<{ part?: string; cancelled?: string; confirmed?: string }> }) {
  const { part = "all", cancelled, confirmed } = await searchParams;
  const showKitchen = part === "kitchen";
  const onlyConfirmed = confirmed === "1";
  const showList = part !== "map" && !showKitchen;
  const showMap = part !== "list" && !showKitchen;
  const withCancelled = cancelled === "1";

  const { reservations, sets, menu, items, rooms } = await loadAll();
  const active = reservations.filter((r) => r.status !== "cancelled");
  const list = [...(withCancelled ? reservations : active)].sort((a, b) => a.time.localeCompare(b.time) || a.guest_name.localeCompare(b.guest_name, "pl"));
  const guests = active.reduce((n, r) => n + r.party_size, 0);
  const deposits = active.reduce((n, r) => n + (r.deposit ? (r.deposit_amount ?? 0) : 0), 0);
  const printed = new Date().toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" });

  const tab = (href: string, label: string, on: boolean) => (
    <Link href={href} className={cn(buttonVariants({ variant: on ? "secondary" : "ghost", size: "sm" }))}>{label}</Link>
  );
  const q = withCancelled ? "&cancelled=1" : "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <PrintButton />
        <div className="flex gap-1">
          {tab(`/print?part=all${q}`, "Lista + mapa", part === "all")}
          {tab(`/print?part=list${q}`, "Tylko lista", part === "list")}
          {tab(`/print?part=map${q}`, "Tylko mapa", part === "map")}
          {tab(`/print?part=kitchen${onlyConfirmed ? "&confirmed=1" : ""}`, "Kuchnia", showKitchen)}
        </div>
        {showKitchen
          ? tab(`/print?part=kitchen${onlyConfirmed ? "" : "&confirmed=1"}`, onlyConfirmed ? "Dodaj oczekujące" : "Tylko potwierdzone", false)
          : tab(`/print?part=${part}${withCancelled ? "" : "&cancelled=1"}`, withCancelled ? "Ukryj anulowane" : "Pokaż anulowane", false)}
        <a href={showKitchen ? `/export/kitchen${onlyConfirmed ? "?confirmed=1" : ""}` : "/export"} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ml-auto")}>Pobierz CSV</a>
      </div>
      <p className="text-sm text-muted-foreground print:hidden">
        W oknie drukowania wybierz „Zapisz jako PDF”, żeby wyeksportować plik. Lista jest układana pionowo (A4), mapa każdej sali poziomo – po jednej kartce na salę.
      </p>

      {showList && (
        <section className="sheet sheet-list mx-auto w-[210mm] max-w-full bg-white p-[10mm] text-black shadow-sm ring-1 ring-black/10">
          <div className="mb-2 flex items-end justify-between border-b border-black pb-1.5">
            <h1 className="text-base font-bold">{EVENT_NAME} – lista rezerwacji</h1>
            <div className="text-right text-[10px] leading-tight text-neutral-600">
              <div>{active.length} rezerwacji · {guests} gości · zadatki {pln(deposits)}</div>
              <div>wydruk: {printed}</div>
            </div>
          </div>
          <table className="w-full border-collapse text-[10px] leading-tight">
            <thead>
              <tr className="border-b border-black text-left">
                <th className="py-1 pr-2">Godz.</th><th className="pr-2">Gość / telefon</th><th className="pr-2 text-right">Os.</th>
                <th className="pr-2">Zestawy</th><th className="pr-2">Zadatek</th><th className="pr-2">Stół</th><th>Uwagi</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className={cn("break-inside-avoid border-b border-neutral-300 align-top", r.status === "cancelled" && "text-neutral-400 line-through")}>
                  <td className="py-0.5 pr-2 font-semibold tabular-nums">{r.time}</td>
                  <td className="pr-2"><b>{r.guest_name}</b> · {r.phone}{r.status === "pending" && <span className="ml-1 font-semibold">(oczekująca)</span>}{r.status === "cancelled" && <span className="ml-1">({STATUS_PL.cancelled})</span>}</td>
                  <td className="pr-2 text-right font-semibold tabular-nums">{r.party_size}</td>
                  <td className="pr-2">{setsText(r, sets, menu) || "—"}</td>
                  <td className="pr-2 whitespace-nowrap">{r.deposit ? pln(r.deposit_amount ?? 0) : "—"}</td>
                  <td className="pr-2">{tablesText(r, items) || "—"}</td>
                  <td>{r.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <KitchenTotals reservations={active} sets={sets} menu={menu} />
        </section>
      )}

      {showKitchen && (() => {
        const src = reservations.filter((r) => (onlyConfirmed ? r.status === "confirmed" : r.status !== "cancelled"));
        const rows = kitchenRows(src, sets, menu, items);
        return (
          <section className="sheet sheet-list mx-auto w-[210mm] max-w-full bg-white p-[10mm] text-black shadow-sm ring-1 ring-black/10">
            <div className="mb-2 flex items-end justify-between border-b border-black pb-1.5">
              <h1 className="text-base font-bold">{EVENT_NAME} – plan dla kuchni</h1>
              <div className="text-right text-[10px] leading-tight text-neutral-600">
                <div>{rows.length} rezerwacji · {src.reduce((n, r) => n + r.party_size, 0)} gości{onlyConfirmed ? " · tylko potwierdzone" : ""}</div>
                <div>wydruk: {printed}</div>
              </div>
            </div>
            <table className="w-full border-collapse text-[10px] leading-tight">
              <thead>
                <tr className="border-b border-black text-left"><th className="py-1 pr-2">Godz.</th><th className="pr-2 text-right">Os.</th><th className="pr-2">Stół</th><th>Zestawy i wybrane dania</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="break-inside-avoid border-b border-neutral-300 align-top">
                    <td className="py-0.5 pr-2 font-semibold tabular-nums">{r.time}</td>
                    <td className="pr-2 text-right font-semibold tabular-nums">{r.party}</td>
                    <td className="pr-2 whitespace-nowrap">{r.tables || "—"}{r.status === "pending" && <span className="ml-1 font-semibold">(ocz.)</span>}</td>
                    <td>
                      {r.lines.length === 0 && "—"}
                      {r.lines.map((l, i) => <div key={i}><b>{l.qty}× {l.name}</b>{l.dishes && ` – ${l.dishes}`}</div>)}
                      {r.missing > 0 && <div className="font-semibold">brak wyboru dań: {r.missing}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <KitchenTotals reservations={src} sets={sets} menu={menu} />
          </section>
        );
      })()}

      {showMap && rooms.map((room) => <MapSheet key={room.id} room={room} items={items.filter((i) => i.room_id === room.id)} allItems={items} reservations={reservations} printed={printed} />)}
    </div>
  );
}

function KitchenTotals({ reservations, sets, menu }: { reservations: Reservation[]; sets: import("@/lib/types").MenuSet[]; menu: import("@/lib/types").MenuItem[] }) {
  const rows = sets
    .map((s) => ({ s, qty: reservations.reduce((n, r) => n + (r.sets.find((x) => x.set_id === s.id)?.qty ?? 0), 0) }))
    .filter((x) => x.qty > 0);
  if (!rows.length) return null;
  const dishes = kitchenTotals(reservations, sets, menu).filter((c) => c.rows.length > 0);
  return (
    <div className="mt-2 break-inside-avoid space-y-0.5 border-t border-black pt-1 text-[10px]">
      <div><b>Zestawy razem: </b>{rows.map((x) => `${x.s.name}: ${x.qty}`).join(" · ")}</div>
      {dishes.map((c) => (
        <div key={c.key}><b>{c.plural}: </b>{c.rows.map((x) => `${x.name} ${x.n}`).join(" · ")}{c.picked < c.need ? ` · bez wyboru: ${c.need - c.picked}` : ""}</div>
      ))}
    </div>
  );
}

function MapSheet({ room, items, allItems, reservations, printed }: { room: Room; items: TableRow[]; allItems: TableRow[]; reservations: Reservation[]; printed: string }) {
  const groups = computeGroups(allItems);
  const owner = new Map<string, { r: Reservation; kind: "taken" | "pending" }>();
  for (const kind of ["pending", "confirmed"] as const)
    for (const r of reservations) if (r.status === kind) for (const id of r.table_ids) owner.set(id, { r, kind: kind === "confirmed" ? "taken" : "pending" });

  const PAD = 30;
  const x0 = Math.max(0, Math.min(...items.map((i) => i.x), room.w) - PAD);
  const y0 = Math.max(0, Math.min(...items.map((i) => i.y), room.h) - PAD);
  const x1 = Math.min(room.w, Math.max(...items.map((i) => i.x + i.w), 0) + PAD);
  const y1 = Math.min(room.h, Math.max(...items.map((i) => i.y + i.h), 0) + PAD);
  const vb = items.length ? { x: x0, y: y0, w: Math.max(400, x1 - x0), h: Math.max(260, y1 - y0) } : { x: 0, y: 0, w: 800, h: 500 };
  const seats = items.filter((i) => i.kind === "table" && !i.blocked).reduce((n, i) => n + i.seats, 0);
  const shown = new Set<string>();

  return (
    <section className="sheet sheet-map mx-auto flex h-[190mm] w-[277mm] max-w-full flex-col bg-white p-[8mm] text-black shadow-sm ring-1 ring-black/10">
      <div className="mb-1 flex items-end justify-between border-b border-black pb-1">
        <h2 className="text-base font-bold">{EVENT_NAME} – {room.name}</h2>
        <div className="text-right text-[10px] leading-tight text-neutral-600">
          <div>{items.filter((i) => i.kind === "table").length} stolików · {seats} miejsc</div>
          <div>wydruk: {printed}</div>
        </div>
      </div>
      <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" className="min-h-0 w-full flex-1">
        {items.filter((i) => i.kind === "decor").map((i) => (
          <g key={i.id}>
            <rect x={i.x} y={i.y} width={i.w} height={i.h} rx={3} fill="#f3f4f6" stroke="#9ca3af" strokeWidth={2} strokeDasharray="6 4" />
            {i.label && <text x={i.x + i.w / 2} y={i.y + i.h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={15} fill="#4b5563">{i.label}</text>}
          </g>
        ))}
        {items.filter((i) => i.kind === "table").map((t) => {
          const o = owner.get(t.id);
          const tone = t.blocked ? TONE.blocked : TONE[o?.kind ?? "free"];
          const g = groups.get(t.id);
          const joined = !!g && g.ids.length > 1;
          const first = joined && !shown.has(g!.id);
          if (joined) shown.add(g!.id);
          return (
            <g key={t.id}>
              <rect x={t.x} y={t.y} width={t.w} height={t.h} rx={6} fill={tone.fill} stroke={tone.stroke} strokeWidth={2.5} />
              <text x={t.x + 8} y={t.y + 17} fontSize={15} fontWeight={700} fill="#111">{t.label}</text>
              <text x={t.x + t.w - 8} y={t.y + 17} textAnchor="end" fontSize={12} fill="#555">{t.seats} os.</text>
              {o && (
                <>
                  <text x={t.x + t.w / 2} y={t.y + t.h / 2 + 6} textAnchor="middle" fontSize={14} fontWeight={700} fill="#111">{o.r.guest_name.slice(0, Math.max(7, Math.floor(t.w / 8.5)))}</text>
                  <text x={t.x + t.w / 2} y={t.y + t.h / 2 + 24} textAnchor="middle" fontSize={12.5} fill="#333">{o.r.time} · {o.r.party_size} os.{o.kind === "pending" ? " ?" : ""}</text>
                </>
              )}
              {first && g && (
                <text x={Math.min(...g.ids.map((id) => allItems.find((i) => i.id === id)!.x))} y={Math.min(...g.ids.map((id) => allItems.find((i) => i.id === id)!.y)) - 7} fontSize={13} fontWeight={700} fill="#92400e">
                  {g.name} · {g.seats} os.
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-4 text-[10px] text-neutral-700">
        {([["free", "wolny"], ["pending", "oczekująca (?)"], ["taken", "potwierdzona"], ["blocked", "zablokowany"]] as const).map(([k, l]) => (
          <span key={k} className="flex items-center gap-1"><span className="inline-block size-2.5 rounded-sm border" style={{ background: TONE[k].fill, borderColor: TONE[k].stroke }} />{l}</span>
        ))}
      </div>
    </section>
  );
}
