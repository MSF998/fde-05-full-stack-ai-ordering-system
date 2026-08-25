# SliceMatic — Stage 3 System Design

Companion to [stage3-prd.md](stage3-prd.md) and [stage3-flows.md](stage3-flows.md). Describes the overall system shape before drilling into modules ([stage3-hld.md](stage3-hld.md)) and implementation detail ([stage3-lld.md](stage3-lld.md)).

---

## 1. Component Diagram

```mermaid
flowchart LR
    subgraph Browser
        UI[Next.js client\nordering flow + admin UI]
    end

    subgraph Vercel
        API[Next.js API routes\n/api/menu /api/orders\n/api/recommend /api/admin/*]
    end

    subgraph Supabase
        DB[(Postgres\nmenu_items, orders,\norder_line_items,\nsettings, admins)]
        Auth[Supabase Auth]
    end

    subgraph External
        OR[OpenRouter\nchat completion API]
    end

    UI -->|anon key: read menu/settings| DB
    UI -->|sign-in| Auth
    UI -->|fetch/POST| API
    API -->|service-role key:\nwrite orders, read history,\nread/write settings, admin queries| DB
    API -->|verify session + admins table| Auth
    API -->|server-only API key| OR

    style DB fill:#1a1a2e,color:#fff
    style Auth fill:#1a1a2e,color:#fff
    style API fill:#0f3460,color:#fff
    style OR fill:#e94560,color:#fff
```

**Trust boundary:** the browser only ever holds the Supabase **anon** key (public, RLS-restricted to menu/settings reads) — it never holds the service-role key or the OpenRouter key. All writes (`orders`, `order_line_items`, `settings`) and all reads of customer history or admin data go through a Next.js API route running server-side with the service-role key. This is the single architectural decision that makes the rest of the security model (see [stage3-nfr-guardrails.md](stage3-nfr-guardrails.md)) hold together.

## 2. Deployment View

| Layer | Where | What |
|---|---|---|
| Frontend + API routes | Vercel | Next.js app in `web/`, deployed from this repo's `web/` subdirectory |
| Database + Auth | Supabase (user's existing project) | Postgres tables + RLS policies, Supabase Auth for admin login |
| AI | OpenRouter (hosted) | Called server-side only, from `/api/recommend` |
| Stage 2 artifact | Unchanged, same repo | `main.py` / `core/` / `config/` / `ui/` / `tests/` continue to exist and pass as-is; not deployed as part of Stage 3, kept for grading history |

```mermaid
flowchart TB
    subgraph "repo (this GitHub repository)"
        Stage2[Stage 2: main.py, core/, config/, ui/, tests/\nunchanged, Python/Gradio]
        Migrations[supabase/migrations/*.sql]
        Web[web/ — Next.js app]
    end

    Migrations -->|supabase db push| SupaProj[(User's Supabase project)]
    Web -->|vercel deploy, root=web/| VercelProj[Vercel deployment\npublic URL]
    VercelProj -->|env vars set in\nVercel dashboard| SupaProj
    VercelProj -->|env var| OpenRouterAPI[OpenRouter API]
```

## 3. Environments

- **Local dev:** `web/.env.local` (gitignored) points at the same Supabase project (no separate dev project required for this scope — a single-outlet MVP doesn't need environment parity beyond what Supabase branching would add, which is out of scope here). `npm run dev` in `web/`.
- **Production:** Vercel project with env vars set in its dashboard, connected to the same Supabase project, auto-deploying from the repo's default branch.

## 4. Data Flow Summary

1. **Menu + settings** flow one way, DB → client, read-only via the anon key (`/api/menu` or direct client read — decided in [stage3-lld.md](stage3-lld.md)).
2. **Orders** flow one way, client → server → DB. The client never writes to Postgres directly.
3. **AI recommendation** flows client → server → OpenRouter → server → client; the server is the only party that ever sees the OpenRouter API key, and the only party that ever reads a customer's order history from Postgres.
4. **Admin reads/writes** flow client → server (authenticated) → DB; gated by both a valid Supabase Auth session and membership in the `admins` table, checked on every request, not just at login.

## 5. Why not [alternative]

Documented briefly so this doesn't need re-litigating later or in the live demo:

- **Single `menu_items` table with a `category` column**, not three separate tables (`bases`, `pizzas`, `toppings`): the three categories share an identical shape (id, name, price, active); a category column is simpler to query for "all active items" and matches the Stage 1 PRD's own naming ("Three tables: `menu_items`, `orders`, `order_line_items`").
- **Toppings as a JSON column on `order_line_items`**, not a fourth normalization table: toppings are always read/written as a unit with their parent line item, never queried independently across orders — the same modeling choice `core.pizzaflow_core._serialize_toppings` already makes for the flat-file log's nested format.
- **Settings as a key/value table**, not a single row of typed columns: makes adding a new tunable rule later a data change, not a schema migration, and keeps the admin settings UI generic (render one row per key) rather than bespoke per field.
- **Service-role key confined to API routes**, never RLS policies alone protecting `orders`: RLS is still enabled and still the backstop, but the *primary* enforcement that a client can't submit a fake total or read another customer's phone number is "the browser never has the key that could do that" — defense in depth, not reliance on one layer.
