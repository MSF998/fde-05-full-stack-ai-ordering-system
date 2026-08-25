# SliceMatic — Stage 3 Low-Level Design (LLD)

Companion to [stage3-hld.md](stage3-hld.md). This is the level of detail a developer implements directly from: DDL, RLS policies, function signatures, request/response shapes, and the AI system prompt text. Nothing here has been executed yet — it is the spec for the build phase in [stage3-build-roadmap.md](stage3-build-roadmap.md).

---

## 1. Schema DDL

```sql
create table menu_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('base','pizza','topping')),
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  active boolean not null default true
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_name text not null,
  phone text not null,
  subtotal numeric(10,2) not null,
  discount numeric(10,2) not null default 0,
  gst numeric(10,2) not null,
  final_total numeric(10,2) not null,
  payment_mode text not null check (payment_mode in ('Cash','Card','UPI'))
);

create table order_line_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  pizza_item_id uuid not null references menu_items(id),
  base_item_id uuid not null references menu_items(id),
  quantity int not null check (quantity > 0),
  unit_price numeric(10,2) not null,
  line_subtotal numeric(10,2) not null,
  toppings jsonb not null default '[]'  -- [{item_id, name, price, qty}]
);

create table settings (
  key text primary key,
  value text not null
);

create table admins (
  email text primary key
);
```

**Seed data (`settings`)** — same values as `config/settings.py`, now DB-editable:

| key | value |
|---|---|
| `discount_threshold` | `5` |
| `discount_rate` | `0.10` |
| `gst_rate` | `0.18` |
| `line_qty_max` | `10` |
| `total_qty_max` | `10` |
| `topping_qty_min` | `0` |
| `topping_qty_max` | `5` |

**Seed data (`menu_items`)** — one INSERT per line of `data/Types_of_Base.txt`, `data/Types_of_Pizza.txt`, `data/Types_of_Toppings.txt`, category set accordingly. Kept as a migration file (`supabase/migrations/..._seed_menu.sql`) rather than an app-side import script, so `supabase db push` alone reproduces the full schema + data.

## 2. RLS Policies

```sql
alter table menu_items enable row level security;
alter table orders enable row level security;
alter table order_line_items enable row level security;
alter table settings enable row level security;
alter table admins enable row level security;

-- menu_items: public can read active items; only service-role writes
create policy menu_items_public_read on menu_items
  for select using (active = true);

-- settings: public can read (client needs it for bill preview); only service-role writes
create policy settings_public_read on settings
  for select using (true);

-- orders / order_line_items: no anon access at all (read or write) —
-- every access goes through an API route using the service-role key, which bypasses RLS by design.
-- No policy is added for the anon role, which means anon has zero access by default (RLS deny-by-default).

-- admins: no anon/authenticated access either — checked only from server-side service-role queries.
```

*Why service-role bypasses RLS entirely for `orders`/`order_line_items`/`admins` rather than policies keyed on `auth.uid()`:* there is no per-customer login in this scope (ordering is anonymous by design, matching Stage 2), so there's no `auth.uid()` to key a customer-scoped policy on. The trust boundary is "only our own server code touches these tables," enforced by keeping the service-role key server-only (see [stage3-nfr-guardrails.md](stage3-nfr-guardrails.md) §Secrets).

## 3. Ported Function Signatures (`web/lib/pizzaflow/`)

TypeScript signatures mirroring `core/pizzaflow_core.py`, same validation rules and error message style:

```ts
// settings.ts
type Settings = {
  discountThreshold: number; discountRate: number; gstRate: number;
  lineQtyMax: number; totalQtyMax: number; toppingQtyMin: number; toppingQtyMax: number;
};
async function getSettings(): Promise<Settings>; // reads DB, falls back to Stage 2 defaults per-key on missing/invalid

// validation.ts
type ValidationResult<T> = { ok: true; value: T } | { ok: false; message: string };
function validateName(raw: string | null): ValidationResult<string>;
function validatePhone(raw: string | null): ValidationResult<string>;
function validateLineQuantity(raw: unknown, settings: Settings): ValidationResult<number>;
function validateToppingQuantity(raw: unknown, settings: Settings): ValidationResult<number>;
function validateOrderTotal(totalQty: number, settings: Settings): ValidationResult<null>;
function validatePaymentMode(raw: string | null): ValidationResult<'Cash' | 'Card' | 'UPI'>;

// pricing.ts
type MenuItem = { id: string; name: string; price: number };
type ToppingLine = { item: MenuItem; qty: number };
type ComputedLine = {
  pizza: MenuItem; base: MenuItem; quantity: number; toppings: ToppingLine[];
  unitPrice: number; lineSubtotal: number;
};
function computeLine(pizza: MenuItem, base: MenuItem, quantity: number, toppings: ToppingLine[]): ComputedLine;

type Bill = {
  lines: ComputedLine[]; totalQty: number; subtotal: number;
  discountApplied: boolean; discount: number; postDiscount: number; gst: number; finalTotal: number;
};
function computeCartBill(lines: ComputedLine[], settings: Settings): Bill;
```

Rounding rule carried over unchanged from Stage 2: every monetary value rounded to 2 decimals at the point it's computed (`unit_price`, `line_subtotal`, `discount`, `gst`, `final_total`), matching `core.pizzaflow_core.compute_line`/`compute_cart_bill`'s `round(..., 2)` calls — avoids float drift across the discount → GST chain.

## 4. API Request/Response Shapes

### `POST /api/orders`
```ts
// Request
{
  name: string; phone: string;
  lines: { pizzaId: string; baseId: string; quantity: number;
           toppings: { id: string; qty: number }[] }[];
  paymentMode: string;
}
// Response (success)
{ orderId: string; bill: Bill; confirmationMessage: string }
// Response (validation failure) — 400
{ error: string }  // human-readable, same tone as Stage 2's validate_* messages
// Response (DB write failure) — 200, not 500: order was priced correctly, only persistence failed
{ orderId: null; bill: Bill; error: string }
```

### `POST /api/recommend`
```ts
// Request
{ phone: string }
// Response — always 200, never throws to the client
{
  recommendation: { pizza: string; topping: string; reason: string } | null;
  hasHistory: boolean; // lets the UI badge "returning" vs "first-time" customer without re-deriving it
}
```

### `GET /api/admin/orders?from=&to=&paymentMode=`
```ts
{
  orders: { id, createdAt, customerName, phone, finalTotal, paymentMode }[];
  revenueTotal: number;
  topPizza: { name: string; count: number } | null;
  busiestHour: { hour: number; count: number } | null;
}
```

### `PATCH /api/admin/settings`
```ts
// Request
{ key: string; value: string }
// Response
{ key: string; value: string }  // or 400 { error } if value fails a per-key range check
```

**Per-key range checks on write** (server-side, in the settings route handler — never trust the admin form alone):
- `discount_threshold`, `line_qty_max`, `total_qty_max`, `topping_qty_max`: positive integer, ≤ 100 (sanity ceiling, not a business rule — just guards against a typo like `5000`).
- `discount_rate`, `gst_rate`: number strictly between 0 and 1.

## 5. AI System Prompt (documented here + copied verbatim to the README per rubric requirement)

```
You are SliceMatic's ordering assistant, a single-outlet pizza delivery brand in
New Ashok Nagar, Delhi. Given a customer's past orders (pizza, base, and topping
choices with how often each was ordered), or a note that they have no order
history yet, recommend exactly ONE pizza and ONE topping combination they might
enjoy next. Reply in at most two sentences: name the pizza+topping, then a short,
friendly reason. If the customer has order history, base the suggestion on a
pattern in it (e.g. a topping they favour, or a pizza style similar to what they
usually order) — do not just repeat their most-ordered item verbatim. If they have
no history, suggest a popular or seasonal choice from the menu provided. Only
recommend items that appear in the menu list given to you. Do not mention prices,
GST, or discounts — that is handled elsewhere in the app.
```

Model: env-configurable via `OPENROUTER_MODEL`; default recommendation documented in the README build task, chosen for low per-request cost given this is a short, low-stakes suggestion, not the core business logic.

## 6. Error Handling Contract

Same top-level rule as Stage 2 (`ui/app.py`'s `try/except Exception` wrapper around every step handler): every API route catches its own errors and returns a structured `{ error: string }` response rather than letting an exception surface as a raw 500 with a stack trace. `/api/recommend` goes one step further and never returns an error status for an AI miss — a failed recommendation is a normal `{ recommendation: null }`, not an error, because it isn't one from the ordering flow's perspective.
