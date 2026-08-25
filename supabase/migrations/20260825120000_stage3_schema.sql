-- Stage 3 schema — SliceMatic full-stack rebuild.
-- See docs/stage3-lld.md §1-2 for the design rationale behind every table and policy below.

-- ----------------------------------------------------------------------
-- menu_items — bases, pizzas, toppings in one table (category column).
-- Public (anon) can read active items; only service-role writes.
-- ----------------------------------------------------------------------
create table if not exists menu_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('base', 'pizza', 'topping')),
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  active boolean not null default true
);

comment on table menu_items is
  'Bases/pizzas/toppings, one table with a category column — same shape across all three, avoids three near-identical tables (see docs/stage3-system-design.md §5).';

-- ----------------------------------------------------------------------
-- orders — one row per completed order. Written only by the server
-- (service-role key inside /api/orders), never directly by a client.
-- ----------------------------------------------------------------------
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_name text not null,
  phone text not null,
  subtotal numeric(10, 2) not null,
  discount numeric(10, 2) not null default 0,
  gst numeric(10, 2) not null,
  final_total numeric(10, 2) not null,
  payment_mode text not null check (payment_mode in ('Cash', 'Card', 'UPI'))
);

comment on table orders is
  'One row per completed order. No anon read/write policy exists — every access goes through the server-side service-role client (see docs/stage3-lld.md §2).';

-- ----------------------------------------------------------------------
-- order_line_items — one row per pizza line within an order.
-- Toppings are nested as jsonb rather than a fourth normalization
-- table, since they are always read/written as a unit with their line.
-- ----------------------------------------------------------------------
create table if not exists order_line_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  pizza_item_id uuid not null references menu_items(id),
  base_item_id uuid not null references menu_items(id),
  quantity int not null check (quantity > 0),
  unit_price numeric(10, 2) not null,
  line_subtotal numeric(10, 2) not null,
  toppings jsonb not null default '[]'::jsonb -- [{item_id, name, price, qty}]
);

comment on table order_line_items is
  'One row per pizza line in an order. toppings is jsonb: [{item_id,name,price,qty}] — mirrors core.pizzaflow_core._serialize_toppings''s nested format from Stage 2.';

-- ----------------------------------------------------------------------
-- settings — key/value business rules, live-editable from the admin
-- dashboard. Read fresh on every request by /api/menu and /api/orders
-- — no caching — so a change takes effect on the very next order with
-- no redeploy. See docs/stage3-prd.md FR-10.
-- ----------------------------------------------------------------------
create table if not exists settings (
  key text primary key,
  value text not null
);

comment on table settings is
  'Business rules (discount threshold/rate, GST rate, quantity caps) as key/value rows — a new rule is a data change, not a migration. Public read (client needs it for bill preview), admin-only write.';

-- ----------------------------------------------------------------------
-- admins — allowlist of admin emails. Supabase Auth alone only proves
-- identity, not role; every /api/admin/* route checks this table too.
-- ----------------------------------------------------------------------
create table if not exists admins (
  email text primary key
);

comment on table admins is
  'Admin-dashboard allowlist. A signed-in Supabase Auth user must also appear here to pass the admin gate (see docs/stage3-lld.md §2) — being logged in is necessary but not sufficient.';

-- ----------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------
alter table menu_items enable row level security;
alter table orders enable row level security;
alter table order_line_items enable row level security;
alter table settings enable row level security;
alter table admins enable row level security;

-- menu_items: public can read active items only; no anon write policy exists.
create policy menu_items_public_read on menu_items
  for select
  using (active = true);

-- settings: public can read every row (needed for client-side bill preview);
-- no anon write policy exists.
create policy settings_public_read on settings
  for select
  using (true);

-- orders / order_line_items / admins: intentionally NO policy for anon or
-- authenticated roles. RLS is deny-by-default, so these three tables have
-- zero client-side access of any kind — every read or write goes through
-- an API route using the service-role key, which bypasses RLS entirely.
-- This is the primary trust boundary (see docs/stage3-system-design.md §1),
-- not a stopgap: there is no per-customer login in this scope to key a
-- customer-scoped policy on, so "only our own server code touches these
-- tables" is the actual security model, not a fallback.
