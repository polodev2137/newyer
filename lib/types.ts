export type Status = "pending" | "confirmed" | "cancelled";

export type Course = "starter" | "soup" | "main" | "dessert" | "sharing";

/** set_id: zestaw-właściciel pozycji; null = wspólna dla wszystkich zestawów */
export type MenuItem = { id: string; course: Course; name: string; active: boolean; set_id: string | null };

export type MenuSet = {
  id: string;
  name: string;
  price: number;
  /** ile osób obejmuje 1 sztuka (sharing plate = 2 lub 4) */
  serves: number;
  /** warianty do wyboru, np. Zupa / Deser / Zupa + deser */
  options: string[];
  /** które dania wchodzą w zestaw (kolejność wg COURSES) */
  courses: Course[];
  /** zestawy, z których dań korzysta też ten zestaw (np. sharing plate bierze zupy i desery z zestawów 1 i 2) */
  menu_from: string[];
  active: boolean;
};

export type Room = { id: string; name: string; sort: number; w: number; h: number; demo?: boolean };

/** Element sali: stolik (rezerwowalny) albo dekoracja (bar, scena, ściana…). */
export type TableRow = {
  id: string;
  room_id: string;
  kind: "table" | "decor";
  label: string;
  seats: number;
  x: number;
  y: number;
  w: number;
  h: number;
  shape: "rect" | "round";
  blocked: boolean;
  /** obrót w krokach co 90° zgodnie z ruchem wskazówek: 0 prawo, 1 dół, 2 lewo, 3 góra (strona krzesła na krótkim boku) */
  rot?: number;
  /** nazwa i liczba miejsc połączonego stołu (ważne tylko, gdy group_sig zgadza się ze składem grupy) */
  group_name?: string | null;
  group_seats?: number | null;
  group_sig?: string | null;
};

/** picks: danie → (id pozycji → ile porcji) */
export type SetQty = { set_id: string; qty: number; choices?: Record<string, number>; picks?: Record<string, Record<string, number>> };

export type Reservation = {
  id: string;
  guest_name: string;
  party_size: number;
  time: string;
  status: Status;
  deposit: boolean;
  deposit_amount: number | null;
  phone: string;
  email: string | null;
  notes: string | null;
  table_ids: string[];
  sets: SetQty[];
  demo?: boolean;
  created_at: string;
};
