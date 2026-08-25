# SliceMatic — Stage 3 High-Level Design (HLD)

Companion to [stage3-system-design.md](stage3-system-design.md). Module-level breakdown of `web/`, the DB schema with relationships, and the API contract table. Field-level DDL and function signatures live in [stage3-lld.md](stage3-lld.md).

---

## 1. Module Map

```
web/
├── app/
│   ├── page.tsx                    Customer ordering flow (all 5 steps, one client component tree)
│   ├── admin/
│   │   ├── login/page.tsx          Supabase Auth sign-in form
│   │   └── page.tsx                Dashboard (orders, summary, settings editor) — server-gated
│   └── api/
│       ├── menu/route.ts           GET  → menu items + settings snapshot
│       ├── orders/route.ts         POST → validate, price, persist an order
│       ├── recommend/route.ts      POST → AI recommendation (fail-open)
│       └── admin/
│           ├── orders/route.ts     GET  → filtered orders + summary (auth-gated)
│           ├── orders/export/route.ts   GET → CSV stream (auth-gated)
│           └── settings/route.ts   GET/PATCH → read/update business rules (auth-gated)
├── lib/
│   ├── supabase/
│   │   ├── client.ts               Browser client (anon key) — menu/settings reads only
│   │   ├── server.ts               Server client bound to the request's auth cookie (admin routes)
│   │   └── admin.ts                Service-role client (order writes, history reads) — server-only
│   ├── pizzaflow/
│   │   ├── settings.ts             Fetch settings table → typed object, with Stage 2 defaults as fallback
│   │   ├── validation.ts           Port of validate_name/validate_phone/validate_line_quantity/
│   │   │                           validate_topping_quantity/validate_order_total/validate_payment
│   │   ├── pricing.ts              Port of compute_line/compute_cart_bill/bill_to_rows
│   │   └── __tests__/*.test.ts     vitest port of tests/test_core.py's edge cases
│   └── openrouter.ts               Chat completion wrapper: system prompt, timeout, typed response
└── components/                     Step1Intake, Step2Cart, Step3Bill, Step4Payment, Step5Confirm,
                                     RecommendationCard, AdminOrdersTable, AdminSummaryTiles,
                                     AdminSettingsEditor
```

**Single responsibility mapping to Stage 2** (kept intentionally 1:1 so anyone who understood `core/pizzaflow_core.py` understands `web/lib/pizzaflow/*`):

| Stage 2 (Python) | Stage 3 (TypeScript) | Responsibility |
|---|---|---|
| `load_menu_file` / `load_all_menus` | `GET /api/menu` reading `menu_items` | Menu loading |
| `validate_*` functions | `lib/pizzaflow/validation.ts` | Input validation |
| `compute_line` / `compute_cart_bill` | `lib/pizzaflow/pricing.ts` | Pricing engine |
| `bill_to_rows` | client-side render of the bill step | Bill formatting |
| `append_order` / `parse_log_file` | `POST /api/orders` writing to Postgres | Order persistence |
| *(new)* | `lib/pizzaflow/settings.ts` | Live business-rule config |
| *(new)* | `lib/openrouter.ts` + `/api/recommend` | AI recommendation |

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    menu_items ||--o{ order_line_items : "pizza_item_id / base_item_id"
    orders ||--o{ order_line_items : "order_id"
    admins }o..o{ auth_users : "email (Supabase Auth)"
    settings {
        text key PK
        text value
    }
    menu_items {
        uuid id PK
        text category "base | pizza | topping"
        text name
        numeric price
        boolean active
    }
    orders {
        uuid id PK
        timestamptz created_at
        text customer_name
        text phone
        numeric subtotal
        numeric discount
        numeric gst
        numeric final_total
        text payment_mode
    }
    order_line_items {
        uuid id PK
        uuid order_id FK
        uuid pizza_item_id FK
        uuid base_item_id FK
        int quantity
        numeric unit_price
        numeric line_subtotal
        jsonb toppings "[{item_id,name,price,qty}]"
    }
    admins {
        text email PK
    }
```

## 3. API Contract Table

| Endpoint | Method | Auth | Request | Response |
|---|---|---|---|---|
| `/api/menu` | GET | none (public) | — | `{ bases[], pizzas[], toppings[], settings }` |
| `/api/orders` | POST | none (public) | `{ name, phone, lines: [{pizza_id, base_id, quantity, toppings: [{id, qty}]}], payment_mode }` | `200 { order_id, bill }` or `400 { error }` |
| `/api/recommend` | POST | none (public) | `{ phone }` | `200 { recommendation: {pizza, topping, reason} \| null }` (never a non-2xx for a normal AI miss — see [stage3-nfr-guardrails.md](stage3-nfr-guardrails.md)) |
| `/api/admin/orders` | GET | admin session | query params: `from`, `to`, `payment_mode` | `{ orders[], revenue_total, top_pizza, busiest_hour }` |
| `/api/admin/orders/export` | GET | admin session | same query params | `text/csv` stream |
| `/api/admin/settings` | GET | admin session | — | `{ [key]: value }` |
| `/api/admin/settings` | PATCH | admin session | `{ key, value }` | `200 { key, value }` or `400 { error }` (range-validated server-side) |

## 4. Security Model (overview — detail in NFR doc)

- **Anon key** (browser): read `menu_items` where `active = true`, read `settings`. Nothing else — enforced by RLS.
- **Service-role key** (server only, inside API routes): full read/write, used for order inserts and history lookups. Never sent to the browser, never in a `NEXT_PUBLIC_*` env var.
- **Admin session** (Supabase Auth): required for all `/api/admin/*` routes; checked server-side against the `admins` table on every request, not cached client-side as a trust decision.

## 5. AI Integration Overview

`lib/openrouter.ts` exposes one function, `getRecommendation(history)`, called only from `/api/recommend`. It owns: the fixed system prompt (documented verbatim in the project README), the model name (env-configurable, default documented in README), a request timeout, and response parsing that treats anything other than a well-formed `{pizza, topping, reason}` as "no recommendation" rather than throwing. No other module talks to OpenRouter directly — this keeps the "fail open, never block ordering" rule enforceable in one place.
