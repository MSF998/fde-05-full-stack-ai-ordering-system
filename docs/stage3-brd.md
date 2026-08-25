# SliceMatic — Stage 3 Business Requirements Document (BRD)

**Scope:** Stage 3 — Full-Stack App + Live Demo (50 pts, due July 2)
**Builds on:** [`PizzaFlow_PRD_Combined.html`](PizzaFlow_PRD_Combined.html) (Stage 1 vision, Part A/B) and the working Stage 2 Gradio MVP (`main.py`, `core/`, `config/`, `ui/`).
**Status:** Draft for review — no code written against this yet.

---

## 1. Business Context

SliceMatic replaced phone-in ordering with a self-service Gradio app in Stage 2. That app runs on one machine, stores orders in a flat text file, has no login, no dashboard, and no way to change a business rule (discount threshold, GST rate) without editing Python and redeploying. It proved the ordering logic works; it does not run the business yet.

Stage 3 turns it into something the actual outlet — one person, Mr. Rajan Sharma — could run: a public ordering site, a database of record, an admin view he can check from his phone, and one AI feature that adds real value rather than a checkbox. It is also the graded deliverable for the FDE Academy PizzaFlow assignment: 50 of 100 points, live public URL mandatory, and any team member may be asked to explain any part of it or live-edit a business rule during the July 2 demo.

## 2. Business Objectives

| # | Objective | Why it matters | How Stage 3 delivers it |
|---|---|---|---|
| B-01 | Orders survive a server restart / are queryable | Flat-file log doesn't scale past ~1,000 orders and has no concurrent-write protection (Stage 1 PRD's own Drawbacks table) | Supabase Postgres, `orders` + `order_line_items` tables |
| B-02 | Owner can see revenue, top sellers, and busy hours without reading a log file | Currently zero visibility beyond eyeballing `orders_log.txt` | Admin dashboard with filters, revenue summary, top pizza, busiest hour, CSV export |
| B-03 | Business rules change without a code deploy | Grader will demo changing the discount threshold live; owner will want to run promotions later | `settings` table read live by pricing + shown/edited in admin dashboard |
| B-04 | Customers get a personalised nudge, not just a static menu | Differentiates from a plain form; required AI feature | AI Recommendation Engine (OpenRouter), shown after intake, before menu |
| B-05 | System is reachable by real customers, not just localhost | Stage 2 only runs on a laptop | Next.js on Vercel, public URL |
| B-06 | Admin actions are attributable to a real person, not open to anyone | Currently zero access control | Supabase Auth + `admins` allowlist table |

## 3. Stakeholders

| Stakeholder | Interest |
|---|---|
| Mr. Rajan Sharma (outlet owner) | Wants order data, revenue visibility, and the ability to tweak pricing rules without calling a developer |
| Customers (18–35, 5 km radius) | Fast, accurate self-service ordering with a transparent bill |
| FDE grader | Verifies the rubric: live Vercel URL, correct Supabase schema, working admin dashboard + auth, AI feature with documented system prompt, and that any team member can explain/modify the code live |
| Dev team (this repo's contributors) | Needs the system explainable — no black-box logic, no undocumented magic constants |

## 4. Success Criteria

- Public Vercel URL loads and completes a full order (intake → cart → bill → payment → confirmation) with no crash on any input, mirroring Stage 2's zero-unhandled-exception bar.
- Every completed order and its line items are queryable in Supabase within seconds of submission.
- Admin can log in, filter orders by date and payment mode, see revenue/top-pizza/busiest-hour, and export CSV.
- Changing `discount_threshold` in the admin settings panel changes the bill on the *next* order placed — no redeploy, no code touch.
- AI recommendation appears for both a returning customer (with order history) and a first-time customer (no history), and its failure (API down, timeout) never blocks or crashes the ordering flow.
- Stage 2 artifact (`main.py`, `core/`, `config/`, `ui/`, `tests/`) remains intact, unmodified, and still passing its 65 tests — it is graded history, not something Stage 3 overwrites.

## 5. Scope

**In scope (Stage 3):**
- Web ordering flow (customer intake → cart → bill → payment → confirmation) as a Next.js app
- Supabase Postgres schema for menu, orders, order line items, live-editable settings, admin allowlist
- Supabase Auth-gated admin dashboard with filters, summaries, CSV export, and a settings editor
- AI Recommendation Engine (Option A) via OpenRouter, triggered after customer intake
- Deployment to Vercel with a working public URL

**Out of scope (explicitly, per Stage 1 PRD's own Drawbacks table and the assignment brief):**
- Real payment processing / gateway integration (payment mode remains confirmatory only)
- Inventory management / stock depletion
- Order modification or cancellation after submission
- Multi-outlet support
- Aggregator (Zomato/Swiggy) integration
- A second or third AI feature (bonus-only, not committed to this scope)

## 6. Assumptions & Constraints

- User (repo owner) already holds a Supabase project and an OpenRouter API key; credentials are supplied via `.env.local` / Vercel env vars, never pasted into chat or committed.
- Menu content (bases, pizzas, toppings, prices) carries over unchanged from Stage 2's `data/*.txt` files as the initial DB seed — Stage 3 does not redesign the menu.
- Business rule *values* (discount threshold 5, discount rate 10%, GST 18%, qty caps) stay the same as Stage 2 by default; only their *storage location* moves from Python constants to a DB table, specifically so they can be changed live.
- Single admin role only (no owner/staff role separation) — sufficient for a one-person outlet and the rubric's ask.
- Timeline: Stage 3 is due July 2; this BRD and the rest of the doc suite precede any code changes per explicit instruction.

## 7. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Supabase RLS misconfigured, exposing customer PII (name/phone) or letting anonymous writes to `orders` | High | `orders`/`order_line_items` writable only via server-side service-role key in an API route, never from the browser; RLS denies anon write |
| OpenRouter outage or slow response blocks the ordering flow | Medium | `/api/recommend` has a timeout + fail-open: on any error, UI proceeds without a recommendation card |
| Live-edited `settings` value (e.g. negative discount, threshold of 0) breaks pricing | Medium | Server-side validation on both write (settings API/admin form) and read (pricing falls back to Stage 2 defaults if a value is missing or out of an allowed range) |
| Grader swaps files expecting Stage 2 behaviour but Stage 3 menu is DB-driven | Low | README explicitly states the Stage 2 "swap the .txt file" test does not apply to Stage 3 — menu is edited via DB/admin instead, per the assignment brief's own Stage 3 requirement ("menu items stored in DB tables — not text files") |
