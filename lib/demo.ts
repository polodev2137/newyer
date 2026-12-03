import { TIME_SLOTS } from "./config";
import { computeGroups, groupSig } from "./layout";
import { itemsFor, needFor, setCourses } from "./menu";
import type { MenuItem, MenuSet, Reservation, Room, TableRow } from "./types";

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
const shuffle = <T,>(xs: T[]) => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
function weighted<T>(items: [T, number][]): T {
  const total = items.reduce((n, [, w]) => n + w, 0);
  let r = Math.random() * total;
  for (const [v, w] of items) if ((r -= w) < 0) return v;
  return items[0][0];
}

/* ---------- układ sal ---------- */

type Part = { dx: number; dy: number; w: number; h: number; seats: number };
type Unit = { w: number; h: number; parts: Part[]; name?: string; seatsOverride?: number };

const RC = (dx: number, dy: number, vertical = false): Part => (vertical ? { dx, dy, w: 80, h: 160, seats: 4 } : { dx, dy, w: 160, h: 80, seats: 4 });
const SQ = (dx = 0, dy = 0): Part => ({ dx, dy, w: 80, h: 80, seats: 2 });

const UNITS = {
  sq2: (): Unit => ({ w: 80, h: 80, parts: [SQ()] }),
  rc4: (): Unit => (Math.random() < 0.25 ? { w: 80, h: 160, parts: [RC(0, 0, true)] } : { w: 160, h: 80, parts: [RC(0, 0)] }),
  j6: (): Unit => ({ w: 240, h: 80, parts: [RC(0, 0), SQ(160, 0)], name: pick(["Przy oknie", "Narożny", "Przy filarze"]) }),
  j8: (): Unit => (Math.random() < 0.5
    ? { w: 320, h: 80, parts: [RC(0, 0), RC(160, 0)], name: pick(["Długi stół", "Rodzinny 8"]) }
    : { w: 160, h: 160, parts: [RC(0, 0), RC(0, 80)], name: pick(["Okrągły 8", "Kwadrat 8"]) }),
  j12: (): Unit => ({ w: 480, h: 80, parts: [RC(0, 0), RC(160, 0), RC(320, 0)], name: "Stół rodzinny" }),
  j16: (): Unit => ({ w: 320, h: 160, parts: [RC(0, 0), RC(160, 0), RC(0, 80), RC(160, 80)], name: "Stół firmowy", seatsOverride: 14 }),
};

function pack(units: Unit[], roomW: number, startY: number, gap = 60) {
  const placed: { unit: Unit; x: number; y: number }[] = [];
  let x = 40, y = startY, rowH = 0;
  for (const u of units) {
    if (x + u.w > roomW - 40) { x = 40; y += rowH + gap; rowH = 0; }
    placed.push({ unit: u, x, y });
    x += u.w + gap;
    rowH = Math.max(rowH, u.h);
  }
  return { placed, bottom: y + rowH };
}

export function generateLayout(sortStart: number) {
  const rooms: Room[] = [];
  const items: TableRow[] = [];
  let n = 0;

  const build = (name: string, roomW: number, units: Unit[], decor: boolean) => {
    const room: Room = { id: crypto.randomUUID(), name, sort: sortStart + rooms.length, w: roomW, h: 600, demo: true };
    const { placed, bottom } = pack(shuffle(units), roomW, decor ? 190 : 60);
    room.h = Math.max(520, bottom + 140);

    if (decor) {
      const mk = (label: string, x: number, y: number, w: number, h: number): TableRow => ({
        id: crypto.randomUUID(), room_id: room.id, kind: "decor", label, seats: 0, x, y, w, h, shape: "rect", blocked: false,
      });
      items.push(mk("Bar", 40, 40, 320, 60), mk("Scena", roomW - 340, 40, 300, 120), mk("Wejście", Math.round(roomW / 2 / 10) * 10 - 50, room.h - 40, 100, 20));
    }
    for (const { unit, x, y } of placed) {
      const members: TableRow[] = unit.parts.map((p) => ({
        id: crypto.randomUUID(), room_id: room.id, kind: "table", label: String(++n), seats: p.seats,
        x: x + p.dx, y: y + p.dy, w: p.w, h: p.h, shape: "rect", blocked: false,
      }));
      if (members.length > 1) {
        const sig = groupSig(members.map((m) => m.id));
        for (const m of members) { m.group_sig = sig; m.group_name = unit.name ?? null; m.group_seats = unit.seatsOverride ?? null; }
      }
      items.push(...members);
    }
    rooms.push(room);
  };

  const many = <T,>(f: () => T, k: number) => Array.from({ length: k }, f);
  build("Sala główna (demo)", 1300, [
    UNITS.j12(), ...many(UNITS.j8, 2), UNITS.j6(), ...many(UNITS.rc4, rnd(5, 7)), ...many(UNITS.sq2, rnd(4, 6)),
  ], true);
  build("Antresola (demo)", 960, [
    UNITS.j16(), UNITS.j8(), ...many(UNITS.rc4, rnd(3, 5)), ...many(UNITS.sq2, rnd(3, 5)),
  ], false);
  return { rooms, items };
}

/* ---------- rezerwacje ---------- */

const FIRST = ["Anna", "Piotr", "Katarzyna", "Marek", "Magdalena", "Tomasz", "Agnieszka", "Michał", "Ewa", "Paweł", "Joanna", "Krzysztof", "Monika", "Jakub", "Aleksandra", "Marcin", "Natalia", "Łukasz", "Karolina", "Adam", "Barbara", "Rafał"];
const LAST = ["Nowak", "Kowalski", "Wiśniewski", "Wójcik", "Kamiński", "Lewandowski", "Zieliński", "Szymański", "Woźniak", "Dąbrowski", "Kozłowski", "Jankowski", "Mazur", "Kwiatkowski", "Krawczyk", "Piotrowski", "Grabowski", "Pawlak", "Michalski", "Król"];
const NOTES = ["Urodziny – prosimy o świeczkę", "Alergia na orzechy", "Wózek dziecięcy", "Prosimy stolik przy oknie", "2 osoby wegetariańskie", "Rocznica ślubu", "Bez glutenu (1 os.)", "Goście przyjadą później"];
/** Polskie nazwiska odmieniają się przez rodzaj: Kowalski → Kowalska dla imion żeńskich. */
const surnameFor = (first: string, last: string) => (first.endsWith("a") && /(ski|cki|dzki)$/.test(last) ? last.slice(0, -1) + "a" : last);
const ascii = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/Ł/g, "L").toLowerCase();

const TIME_WEIGHTS: [string, number][] = TIME_SLOTS.map((t) => [t, ["19:00", "19:30", "20:00", "20:30", "21:00"].includes(t) ? 5 : 2]);

function setsFor(party: number, sets: MenuSet[], menu: MenuItem[]): Reservation["sets"] {
  const active = sets.filter((s) => s.active);
  const singles = active.filter((s) => s.serves === 1);
  const plates = (k: number) => active.find((s) => s.serves === k);
  const counts = new Map<string, { s: MenuSet; qty: number }>();
  const add = (s: MenuSet) => {
    const e = counts.get(s.id) ?? { s, qty: 0 };
    e.qty++;
    counts.set(s.id, e);
  };
  let left = party;
  while (left > 0) {
    if (left >= 4 && plates(4) && Math.random() < 0.35) { add(plates(4)!); left -= 4; }
    else if (left >= 2 && plates(2) && Math.random() < 0.4) { add(plates(2)!); left -= 2; }
    else if (singles.length) { add(pick(singles)); left -= 1; }
    else break;
  }
  return [...counts.entries()].map(([set_id, { s, qty }]) => {
    const picks: Record<string, Record<string, number>> = {};
    for (const c of setCourses(s)) {
      const opts = itemsFor(s, c, menu).filter((m) => m.active);
      if (!opts.length) continue;
      const n = needFor(s, c, qty);
      const p: Record<string, number> = {};
      for (let i = 0; i < n; i++) { const m = pick(opts); p[m.id] = (p[m.id] ?? 0) + 1; }
      picks[c] = p;
    }
    return { set_id, qty, ...(Object.keys(picks).length ? { picks } : {}) };
  });
}

export function generateReservations(items: TableRow[], sets: MenuSet[], menu: MenuItem[], target = 70) {
  // sloty do przypisania: pojedynczy stolik albo cały połączony stół
  const groups = computeGroups(items);
  const slots = new Map<string, { ids: string[]; seats: number }>();
  for (const g of groups.values()) slots.set(g.id, { ids: g.ids, seats: g.seats });
  const free = shuffle([...slots.values()]);

  const parties: number[] = [];
  let total = 0;
  while (total < target) {
    let p = weighted<number>([[2, 30], [3, 10], [4, 25], [5, 6], [6, 10], [7, 4], [8, 8], [10, 3], [12, 2]]);
    if (total + p > target + 2) p = Math.max(2, target - total);
    parties.push(p);
    total += p;
  }
  parties.push(2, 3); // dwie anulowane na koniec

  return parties.map((party, i): Omit<Reservation, "created_at"> => {
    const cancelled = i >= parties.length - 2;
    const status = cancelled ? "cancelled" : weighted<Reservation["status"]>([["confirmed", 62], ["pending", 30]]);
    const first = pick(FIRST), last = surnameFor(first, pick(LAST));
    const deposit = status === "confirmed" ? Math.random() < 0.7 : Math.random() < 0.25;

    let table_ids: string[] = [];
    if (!cancelled && Math.random() > 0.12) {
      const bySize = [...free].sort((a, b) => a.seats - b.seats);
      const fit = bySize.find((s) => s.seats >= party);
      if (fit) { table_ids = fit.ids; free.splice(free.indexOf(fit), 1); }
      else {
        // duża grupa: zestaw dwa wolne stoły obok siebie (najmniejsza para, która się mieści)
        let best: [number, number] | null = null;
        for (let a = 0; a < bySize.length; a++)
          for (let b = a + 1; b < bySize.length; b++)
            if (bySize[a].seats + bySize[b].seats >= party && (!best || bySize[a].seats + bySize[b].seats < bySize[best[0]].seats + bySize[best[1]].seats)) best = [a, b];
        if (best) {
          const pair = [bySize[best[0]], bySize[best[1]]];
          table_ids = pair.flatMap((x) => x.ids);
          for (const x of pair) free.splice(free.indexOf(x), 1);
        }
      }
    }
    const noSets = !cancelled && i === 3; // jedna rezerwacja bez zestawów – pokazuje ostrzeżenie

    return {
      id: crypto.randomUUID(),
      guest_name: `${first} ${last}`,
      party_size: party,
      time: weighted(TIME_WEIGHTS),
      status,
      deposit,
      deposit_amount: deposit ? Math.max(100, Math.round((party * 50) / 50) * 50) : null,
      phone: `5${rnd(0, 9)}${rnd(0, 9)} ${rnd(100, 999)} ${rnd(100, 999)}`,
      email: Math.random() < 0.35 ? `${ascii(first)}.${ascii(last)}@example.com` : null,
      notes: Math.random() < 0.25 ? pick(NOTES) : null,
      table_ids,
      sets: noSets ? [] : setsFor(party, sets, menu),
      demo: true,
    };
  });
}
