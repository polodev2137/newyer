import type { Room, TableRow } from "./types";

export const GRID = 20;
export const SNAP = 10;
export const MAGNET = 14;

export type Preset = {
  key: string;
  name: string;
  kind: "table" | "decor";
  seats: number;
  w: number;
  h: number;
  label?: string;
  hint: string;
};

/** Klocki do budowy sali. Stoliki 4-os. i 2-os. łączą się magnesem w większe stoły. */
export const PRESETS: Preset[] = [
  { key: "sq2", name: "Stolik 2 os.", kind: "table", seats: 2, w: 80, h: 80, hint: "kwadrat" },
  { key: "rc4", name: "Stolik 4 os.", kind: "table", seats: 4, w: 160, h: 80, hint: "prostokąt (3–4 osoby)" },
  { key: "rc5", name: "Stolik 5 os.", kind: "table", seats: 5, w: 160, h: 80, hint: "4 os. + krzesło na krótkim boku" },
  { key: "bar", name: "Bar", kind: "decor", seats: 0, w: 240, h: 60, label: "Bar", hint: "dekoracja" },
  { key: "stage", name: "Scena", kind: "decor", seats: 0, w: 300, h: 140, label: "Scena", hint: "dekoracja" },
  { key: "door", name: "Wejście", kind: "decor", seats: 0, w: 100, h: 20, label: "Wejście", hint: "dekoracja" },
  { key: "wall", name: "Ściana", kind: "decor", seats: 0, w: 400, h: 20, label: "", hint: "dekoracja" },
  { key: "col", name: "Kolumna", kind: "decor", seats: 0, w: 40, h: 40, label: "", hint: "dekoracja" },
];

type Box = { x: number; y: number; w: number; h: number };

const overlapLen = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

export function overlaps(a: Box, b: Box) {
  return overlapLen(a.x, a.x + a.w, b.x, b.x + b.w) > 1 && overlapLen(a.y, a.y + a.h, b.y, b.y + b.h) > 1;
}

/** Krawędzie stykają się (po złożeniu z klocków) */
export function touching(a: Box, b: Box) {
  const ox = overlapLen(a.x, a.x + a.w, b.x, b.x + b.w);
  const oy = overlapLen(a.y, a.y + a.h, b.y, b.y + b.h);
  const sideX = Math.abs(a.x + a.w - b.x) <= 1 || Math.abs(b.x + b.w - a.x) <= 1;
  const sideY = Math.abs(a.y + a.h - b.y) <= 1 || Math.abs(b.y + b.h - a.y) <= 1;
  return (sideX && oy > 1) || (sideY && ox > 1);
}

export type Group = {
  id: string;
  ids: string[];
  /** liczba miejsc: nadpisanie ręczne albo suma stolików */
  seats: number;
  labels: string[];
  /** nazwa własna albo np. „4 + 5” */
  name: string;
  /** czy nazwa/miejsca ustawione ręcznie */
  custom: boolean;
  /** podpis składu – po zmianie składu ręczne nadpisanie przestaje obowiązywać */
  sig: string;
};

export const groupSig = (ids: string[]) => [...ids].sort().join(",");

/** Stoliki w tej samej sali, które stykają się krawędziami, tworzą jeden większy stół. */
export function computeGroups(items: TableRow[]) {
  const tables = items.filter((i) => i.kind === "table");
  const parent = new Map(tables.map((t) => [t.id, t.id]));
  const find = (x: string): string => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x)!)), parent.get(x)!));
  for (let i = 0; i < tables.length; i++)
    for (let j = i + 1; j < tables.length; j++)
      if (tables[i].room_id === tables[j].room_id && touching(tables[i], tables[j])) parent.set(find(tables[i].id), find(tables[j].id));

  const groups = new Map<string, { id: string; members: TableRow[] }>();
  for (const t of tables) {
    const root = find(t.id);
    const g = groups.get(root) ?? { id: root, members: [] };
    g.members.push(t);
    groups.set(root, g);
  }
  const byTable = new Map<string, Group>();
  for (const raw of groups.values()) {
    const members = [...raw.members].sort((a, b) => a.label.localeCompare(b.label, "pl", { numeric: true }));
    const ids = members.map((m) => m.id);
    const sig = groupSig(ids);
    const sum = members.reduce((n, m) => n + m.seats, 0);
    const valid = members.length > 1 ? members.filter((m) => m.group_sig === sig) : [];
    const nameFrom = valid.find((m) => m.group_name)?.group_name;
    const seatsFrom = valid.find((m) => m.group_seats != null)?.group_seats;
    const labels = members.map((m) => m.label);
    const g: Group = {
      id: raw.id,
      ids,
      labels,
      sig,
      seats: seatsFrom ?? sum,
      name: nameFrom || labels.join(" + "),
      custom: !!nameFrom || seatsFrom != null,
    };
    for (const id of ids) byTable.set(id, g);
  }
  return byTable;
}

/** Magnes: dociąga klocek do krawędzi sąsiadów (stykanie i wyrównanie). */
export function magnet(item: Box, x: number, y: number, others: Box[]) {
  let bx = x, by = y, dx = MAGNET + 1, dy = MAGNET + 1;
  for (const o of others) {
    const nearY = y < o.y + o.h + MAGNET && y + item.h > o.y - MAGNET;
    const nearX = x < o.x + o.w + MAGNET && x + item.w > o.x - MAGNET;
    if (nearY)
      for (const c of [o.x - item.w, o.x + o.w, o.x, o.x + o.w - item.w]) {
        const d = Math.abs(x - c);
        if (d < dx) { dx = d; bx = c; }
      }
    if (nearX)
      for (const c of [o.y - item.h, o.y + o.h, o.y, o.y + o.h - item.h]) {
        const d = Math.abs(y - c);
        if (d < dy) { dy = d; by = c; }
      }
  }
  return { x: dx <= MAGNET ? bx : x, y: dy <= MAGNET ? by : y };
}

export const snap = (v: number) => Math.round(v / SNAP) * SNAP;

export function clampToRoom(b: Box, room: Pick<Room, "w" | "h">) {
  return {
    x: Math.min(room.w - b.w, Math.max(0, b.x)),
    y: Math.min(room.h - b.h, Math.max(0, b.y)),
  };
}

/** Pierwsze wolne miejsce na siatce dla nowego klocka */
export function freeSpot(room: Room, w: number, h: number, existing: Box[]) {
  for (let y = GRID; y + h <= room.h; y += GRID)
    for (let x = GRID; x + w <= room.w; x += GRID)
      // zostaw odstęp, żeby nowy klocek nie połączył się przypadkiem z sąsiadem
      if (!existing.some((o) => overlaps({ x: x - GRID, y: y - GRID, w: w + 2 * GRID, h: h + 2 * GRID }, o))) return { x, y };
  return { x: 0, y: 0 };
}
