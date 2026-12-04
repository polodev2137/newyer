import type { Course, MenuItem, MenuSet, Reservation, SetQty } from "./types";

export const COURSES: { key: Course; label: string; plural: string }[] = [
  { key: "starter", label: "Przystawka", plural: "Przystawki" },
  { key: "soup", label: "Zupa", plural: "Zupy" },
  { key: "main", label: "Danie główne", plural: "Dania główne" },
  { key: "sharing", label: "Danie główne (sharing)", plural: "Dania sharing" },
  { key: "dessert", label: "Deser", plural: "Desery" },
];
export const COURSE_LABEL = Object.fromEntries(COURSES.map((c) => [c.key, c.label])) as Record<Course, string>;

/** Domyślne dania zestawu bez własnej listy (np. sprzed zmiany) */
export const setCourses = (s: MenuSet): Course[] => (s.courses?.length ? s.courses : ["starter", "soup", "main", "dessert"]);

/** Ile porcji danego dania trzeba wybrać: sharing = 1 półmisek na sztukę zestawu, reszta = 1 na osobę */
export const needFor = (s: MenuSet, course: Course, qty: number) => (course === "sharing" ? qty : qty * s.serves);

/** W zestawach sharing zupa i deser są opcjonalne: needFor to wtedy tylko limit, nie wymóg */
export const isOptional = (s: MenuSet, course: Course) => course !== "sharing" && setCourses(s).includes("sharing");

/** Ile porcji trzeba wybrać (0 dla dań opcjonalnych) */
export const requiredFor = (s: MenuSet, course: Course, qty: number) => (isOptional(s, course) ? 0 : needFor(s, course, qty));

export const pickedTotal = (picks: Record<string, number> | undefined) => Object.values(picks ?? {}).reduce((a, b) => a + b, 0);

/** „Zupa: 3× Żurek, 1× Krem · Deser: 4× Sernik” (tylko to, co wybrano) */
export function picksText(q: SetQty, items: MenuItem[]) {
  const name = (id: string) => items.find((i) => i.id === id)?.name ?? "?";
  return COURSES.flatMap((c) => {
    const p = Object.entries(q.picks?.[c.key] ?? {}).filter(([, n]) => n > 0);
    return p.length ? [`${c.label}: ${p.map(([id, n]) => `${n}× ${name(id)}`).join(", ")}`] : [];
  }).join(" · ");
}

/** Sumy dla kuchni: danie → pozycja → liczba porcji (oraz ile porcji brakuje wyboru) */
export function kitchenTotals(reservations: Reservation[], sets: MenuSet[], items: MenuItem[]) {
  const setOf = new Map(sets.map((s) => [s.id, s]));
  const out = new Map<Course, { counts: Map<string, number>; need: number; picked: number }>();
  for (const r of reservations) {
    for (const q of r.sets) {
      const s = setOf.get(q.set_id);
      if (!s) continue;
      for (const c of setCourses(s)) {
        const e = out.get(c) ?? { counts: new Map(), need: 0, picked: 0 };
        e.need += requiredFor(s, c, q.qty);
        for (const [id, n] of Object.entries(q.picks?.[c] ?? {})) {
          if (n <= 0) continue;
          // ta sama nazwa w kilku zestawach = jedna pozycja dla kuchni
          const key = (items.find((i) => i.id === id)?.name ?? "?").trim().toLowerCase();
          e.counts.set(key, (e.counts.get(key) ?? 0) + n);
          e.picked += n;
        }
        out.set(c, e);
      }
    }
  }
  return COURSES.flatMap((c) => {
    const e = out.get(c.key);
    if (!e) return [];
    const label = (key: string) => items.find((i) => i.name.trim().toLowerCase() === key)?.name ?? key;
    const rows = [...e.counts.entries()].map(([id, n]) => ({ id, name: label(id), n })).sort((a, b) => a.name.localeCompare(b.name, "pl"));
    return [{ ...c, rows, need: e.need, picked: e.picked }];
  });
}

/** Pozycje dostępne w zestawie dla danego dania: własne + z zestawów wskazanych w „menu_pull” dla tego dania */
export const itemsFor = (s: MenuSet, course: Course, menu: MenuItem[]) =>
  menu.filter((m) => m.course === course && (m.set_id === s.id || (s.menu_pull?.[course] ?? []).includes(m.set_id)));
