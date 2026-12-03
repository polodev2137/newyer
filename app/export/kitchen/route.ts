import { loadAll } from "@/lib/data";
import { kitchenLinesText, kitchenRows } from "@/lib/kitchen";
import { STATUS_PL } from "@/lib/print";

const esc = (v: string | number | null | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;

// CSV dla kuchni: bez imion, telefonów, e-maili i zadatków. ?confirmed=1 = tylko potwierdzone.
export async function GET(req: Request) {
  const onlyConfirmed = new URL(req.url).searchParams.get("confirmed") === "1";
  const { reservations, sets, menu, items } = await loadAll();
  const src = reservations.filter((r) => (onlyConfirmed ? r.status === "confirmed" : r.status !== "cancelled"));
  const rows = kitchenRows(src, sets, menu, items).map((r) => [
    r.time, r.party, r.tables, STATUS_PL[r.status], kitchenLinesText(r), r.lines.map((l) => l.dishes).filter(Boolean).join(" | "), r.missing || "",
  ]);
  const head = ["Godzina", "Osoby", "Stół", "Status", "Zestawy", "Wybrane dania", "Brakuje wyboru (porcje)"];
  const csv = "﻿" + [head, ...rows].map((row) => row.map(esc).join(";")).join("\r\n");
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kuchnia-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
