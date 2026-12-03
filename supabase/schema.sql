-- Wklej całość w Supabase → SQL Editor → Run

create table if not exists menu_sets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(10,2) not null default 0,
  serves int not null default 1 check (serves > 0),   -- ile osób obejmuje 1 sztuka zestawu
  options text[] not null default '{}',               -- (stare, nieużywane)
  courses text[] not null default '{starter,soup,main,dessert}', -- które dania wchodzą w zestaw
  menu_pull jsonb not null default '{}',             -- dania pobierane z innych zestawów: {"soup":[id,...]}
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists menu_items (
  id uuid primary key default gen_random_uuid(),
  course text not null check (course in ('starter','soup','main','dessert','sharing')),
  name text not null,
  active boolean not null default true,
  set_id uuid references menu_sets(id) on delete cascade, -- zestaw, do którego należy pozycja
  created_at timestamptz not null default now()
);

create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort int not null default 0,
  w int not null default 1400,
  h int not null default 900,
  demo boolean not null default false
);

create table if not exists tables (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  kind text not null default 'table' check (kind in ('table','decor')),
  label text not null,
  seats int not null default 4,
  x int not null default 50,
  y int not null default 50,
  w int not null default 80,
  h int not null default 80,
  shape text not null default 'rect' check (shape in ('rect','round')),
  blocked boolean not null default false,
  group_name text,     -- nazwa połączonego stołu
  group_seats int,     -- liczba miejsc połączonego stołu (nadpisanie sumy)
  rot smallint not null default 0 check (rot between 0 and 3), -- obrót co 90° (0 prawo, 1 dół, 2 lewo, 3 góra)
  group_sig text       -- podpis składu grupy; nadpisanie ważne tylko gdy skład się zgadza
);

create table if not exists reservations (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null,
  party_size int not null check (party_size > 0),
  time text not null,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  deposit boolean not null default false,
  deposit_amount numeric(10,2),
  phone text not null,
  email text,
  notes text,
  table_ids uuid[] not null default '{}',
  sets jsonb not null default '[]',   -- [{ "set_id": "...", "qty": 2, "choices": {"Zupa": 1} }]
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Dostęp tylko dla zalogowanych użytkowników
alter table menu_sets enable row level security;
alter table menu_items enable row level security;
alter table rooms enable row level security;
alter table tables enable row level security;
alter table reservations enable row level security;

drop policy if exists "staff all" on menu_sets;
drop policy if exists "staff all" on menu_items;
drop policy if exists "staff all" on rooms;
drop policy if exists "staff all" on tables;
drop policy if exists "staff all" on reservations;
create policy "staff all" on menu_sets for all to authenticated using (true) with check (true);
create policy "staff all" on menu_items for all to authenticated using (true) with check (true);
create policy "staff all" on rooms for all to authenticated using (true) with check (true);
create policy "staff all" on tables for all to authenticated using (true) with check (true);
create policy "staff all" on reservations for all to authenticated using (true) with check (true);

-- Przykładowe dane startowe (podmień w aplikacji na swoje)
insert into menu_sets (name, price, serves, courses) values
  ('Zestaw 1', 300, 1, '{starter,soup,main,dessert}'),
  ('Zestaw 2', 250, 1, '{starter,soup,main,dessert}'),
  ('Zestaw 3 – sharing plate (2 os.)', 290, 2, '{soup,sharing,dessert}'),
  ('Zestaw 3 – sharing plate (4 os.)', 520, 4, '{soup,sharing,dessert}');

insert into rooms (name) values ('Sala główna');

insert into tables (room_id, label, seats, x, y, w, h)
select r.id, v.label, v.seats, v.x, v.y, v.w, v.h
from rooms r, (values
  ('1', 2, 40, 40, 80, 80), ('2', 2, 140, 40, 80, 80),
  ('3', 4, 40, 160, 160, 80), ('4', 4, 240, 160, 160, 80)
) as v(label, seats, x, y, w, h);
