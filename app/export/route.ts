import { loadAll } from "@/lib/data";
import { setsText, STATUS_PL, tablesText } from "@/lib/print";

const esc = (v: string | number | null | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;

// Eksport CSV (średnik + BOM, żeby polski Excel otworzył poprawnie). Dostępny tylko po zalogowaniu (proxy.ts).
export async function GET() {
  const { reservations, sets, items } = await loadAll();
  const head = ["Godzina", "Gość", "Osoby", "Status", "Telefon", "E-mail", "Zestawy", "Zadatek", "Kwota zadatku", "Stoły", "Notatka"];
  const rows = [...reservations]
    .sort((a, b) => a.time.localeCompare(b.time) || a.guest_name.localeCompare(b.guest_name, "pl"))
    .map((r) => [
      r.time, r.guest_name, r.party_size, STATUS_PL[r.status], r.phone, r.email, setsText(r, sets),
      r.deposit ? "tak" : "nie", r.deposit_amount ?? "", tablesText(r, items), r.notes,
    ]);
  const csv = "﻿" + [head, ...rows].map((row) => row.map(esc).join(";")).join("\r\n");
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rezerwacje-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
