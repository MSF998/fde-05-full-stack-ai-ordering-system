# SliceMatic — Stage 3 Product Requirements Document (PRD)

**Scope:** Stage 3 full-stack rebuild. Extends the Stage 1 PRD (`PizzaFlow_PRD_Combined.html`) — FR-01 through FR-07 and NFR-01 through NFR-05 there still apply; this document adds FR-08+ / NFR-06+ for what's new in Stage 3. See [stage3-brd.md](stage3-brd.md) for the business case.

---

## 1. Product Vision (Stage 3 addendum)

The Stage 1 vision was a validated, self-service ordering flow. Stage 3 makes that flow a real, always-on product: reachable by URL, backed by a database an owner can query and an admin dashboard he can read on his phone, with pricing rules he can tune without a developer, and one AI touch that makes the ordering experience feel considered rather than generic.

## 2. Personas

| Persona | Goal |
|---|---|
| **Customer** | Place an order in under 90 seconds, see an accurate bill before paying, optionally get a useful suggestion |
| **Owner/Admin** (Mr. Rajan Sharma) | Check today's revenue and busiest hour without opening a spreadsheet; adjust the discount rule for a promotion |
| **FDE Grader** | Verify the app runs live, the schema is sound, the AI feature is real (not decorative), and any team member can explain or modify any part of it on the spot |

## 3. Functional Requirements

### FR-08 — Web Ordering Flow
- Same 5 conceptual steps as Stage 2 (intake → cart → bill → payment → confirmation), delivered as a Next.js web app instead of Gradio.
- Client renders a live bill preview as the cart is built (recomputed in the browser for responsiveness) but the **server is the sole source of truth** — `/api/orders` recomputes the full bill from scratch server-side before persisting; a tampered/stale client total is never trusted.
- No step may be skipped by direct navigation — the app gates each step behind the previous one's validation, same rule as Stage 2's `gr.State`-gated flow.

### FR-09 — Menu Served from Database
- `GET /api/menu` returns bases/pizzas/toppings from Supabase `menu_items` (not `.txt` files).
- Inactive items (`active = false`) are excluded from the response — gives the admin a soft-delete/86 mechanism without a schema change.

### FR-10 — Live-Configurable Business Rules
- Discount threshold, discount rate, GST rate, per-line quantity cap, per-order quantity cap, and per-topping quantity cap are stored in a `settings` table, not hardcoded.
- Both `/api/menu` (for client-side bill preview) and `/api/orders` (for the authoritative calculation) read `settings` fresh on every request — no build-time or long-lived cache.
- If a `settings` row is missing or holds an out-of-range value, the system falls back to the Stage 2 default for that value and logs a warning server-side — it never crashes or blocks ordering.
- Acceptance test: an admin changes `discount_threshold` from 5 to 3 in the dashboard; the next order of qty 3 receives the discount with no code change or redeploy.

### FR-11 — Order Persistence to Supabase
- Every completed order writes one `orders` row and one or more `order_line_items` rows (one per pizza line, toppings nested as JSON on the line).
- Writes happen via a server-side Supabase client using the service-role key inside the `/api/orders` route handler — never a direct client-side insert.
- Matches Stage 2's append-only guarantee: no update or delete path exists for a submitted order in this scope.

### FR-12 — Admin Authentication
- Supabase Auth (email + password) gates `/admin/*`.
- Being logged in is necessary but not sufficient: the signed-in email must also appear in the `admins` table, checked server-side on every admin request — a stray Supabase Auth signup does not grant dashboard access.

### FR-13 — Admin Dashboard
- Orders list, filterable by date range and payment mode.
- Summary tiles: total revenue (post-GST, matching what customers paid), top-selling pizza by quantity, busiest hour of day (aggregated from `orders.created_at`).
- CSV export of the currently filtered order set via `GET /api/admin/orders/export`.
- Settings editor: view and update the same rows FR-10 reads, with server-side range validation before write.

### FR-14 — AI Recommendation Engine (Option A)
- After Step 1 (name + phone) and before the menu step, the client calls `POST /api/recommend { phone }`.
- Server looks up that phone number's past `orders`/`order_line_items` (service-role client — this table is not publicly readable).
- **Returning customer:** system prompt asks the model for one pizza + topping combination based on order history, with a short reason.
- **First-time customer:** same endpoint, prompt branches to suggest a popular/seasonal pick — customer never sees an error state for having no history.
- **Any failure** (timeout, malformed response, OpenRouter error): endpoint returns `{ recommendation: null }`; the UI silently skips the card. The ordering flow never blocks on this call.
- Model and exact system prompt text are fixed constants in code and documented verbatim in the project README (required for grading), not something the grader has to guess at.

### FR-15 — Deployment
- Frontend + API routes deployed to Vercel with a public URL.
- Database + Auth on the user's existing Supabase project.
- Environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`) set in Vercel's dashboard, not committed.

## 4. Non-Functional Requirements (Stage 3 addendum)

Full detail in [stage3-nfr-guardrails.md](stage3-nfr-guardrails.md); summarised here for traceability:

| # | Requirement |
|---|---|
| NFR-06 | No unhandled exception under any input, same bar as Stage 2's 8 edge cases — now including network/API failures (Supabase down, OpenRouter down) |
| NFR-07 | Customer PII (name, phone) never readable by the anon/public Supabase role — only server-side (service-role) or authenticated-admin reads |
| NFR-08 | Secrets (`SUPABASE_SERVICE_ROLE_KEY`, `OPENROUTER_API_KEY`) never shipped to the browser bundle |
| NFR-09 | AI feature call has a hard timeout and fails open (skips, doesn't block) |
| NFR-10 | Business rule changes via the settings table take effect on the next request, no deploy |

## 5. User Stories (new for Stage 3)

1. As a customer, I want to see the outlet's actual menu even if I've never used the app before, so I trust the prices are current.
2. As a returning customer, I want a quick, relevant suggestion based on what I've ordered before, so choosing feels faster.
3. As a first-time customer, I want the app to work exactly the same even though I have no order history — no broken or empty-feeling screen.
4. As the owner, I want to log in and see today's revenue and busiest hour without asking anyone, so I can staff appropriately.
5. As the owner, I want to change the discount threshold from the dashboard when I run a promotion, without needing a developer.
6. As the owner, I want to export my orders as a CSV, so I can do further analysis in a spreadsheet.
7. As a grader, I want to inspect the Supabase schema and see why each table exists, so I can verify the team understands their own design.
8. As a grader, I want to change a business rule live and see it reflected immediately, so I can verify the system isn't hardcoded.

## 6. Out of Scope (Stage 3)

Same list as [stage3-brd.md](stage3-brd.md) §5 — real payment gateway, inventory, order edit/cancel, multi-outlet, aggregator integration, second AI feature.

## 7. Dependencies

- Supabase project (Postgres + Auth) — already provisioned by the user.
- OpenRouter API key — already held by the user.
- Vercel account for deployment.
- Stage 2's `core/pizzaflow_core.py` and `config/settings.py` as the reference implementation for validation/pricing rules being ported to TypeScript (see [stage3-lld.md](stage3-lld.md)).
