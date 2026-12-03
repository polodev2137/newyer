export type Status = "pending" | "confirmed" | "cancelled";

export type MenuSet = { id: string; name: string; price: number; active: boolean };

export type TableRow = {
  id: string;
  label: string;
  seats: number;
  x: number;
  y: number;
  w: number;
  h: number;
  shape: "rect" | "round";
  blocked: boolean;
};

export type SetQty = { set_id: string; qty: number };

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
  created_at: string;
};
