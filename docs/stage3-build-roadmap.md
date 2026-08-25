# SliceMatic — Stage 3 Build Roadmap

Companion to the full doc set: [BRD](stage3-brd.md) → [PRD](stage3-prd.md) → [Flows](stage3-flows.md) → [Wireframes](https://claude.ai/code/artifact/dde239a3-618e-4782-b9cc-3c25c11ea53d) → [System Design](stage3-system-design.md) → [HLD](stage3-hld.md) → [LLD](stage3-lld.md) → [NFRs/Guardrails](stage3-nfr-guardrails.md) → this roadmap. This is the only document that turns into code — everything above it is the spec being executed here. Due date: **July 2**.

---

## Milestones

### M0 — Docs sign-off (this doc set)
Deliverable: this file and its seven companions, reviewed and approved before any code is written. **Current status: awaiting review.**

### M1 — Schema + scaffold
- `supabase/migrations/`: DDL from [stage3-lld.md](stage3-lld.md) §1, RLS from §2, menu seed from Stage 2's `data/*.txt`, settings seed.
- `web/`: Next.js (App Router, TypeScript, Tailwind) scaffold, brand colors carried over from `config/settings.py` (`NAVY #1A1A2E`, `PINK #C2185B`).
- `web/lib/supabase/{client,server,admin}.ts` per [stage3-hld.md](stage3-hld.md) §1.
- Checkpoint: `supabase db push` applies cleanly against the user's project; `npm run dev` serves a blank Next.js shell reading a live `/api/menu` response.

### M2 — Business logic port
- `web/lib/pizzaflow/{settings,validation,pricing}.ts` — signatures from [stage3-lld.md](stage3-lld.md) §3, ported line-for-line from `core/pizzaflow_core.py`.
- `web/lib/pizzaflow/__tests__/*.test.ts` (vitest) — same cases as `tests/test_core.py`.
- Checkpoint: `npm test` green, all 8 edge cases + discount boundary + GST-on-post-discount covered.

### M3 — Ordering flow (customer-facing)
- API routes: `/api/menu`, `/api/orders` per [stage3-lld.md](stage3-lld.md) §4.
- UI: Step1Intake → Step2Cart → Step3Bill → Step4Payment → Step5Confirm, per [stage3-flows.md](stage3-flows.md) §1.
- Checkpoint: a full order placed through the UI produces one `orders` row and matching `order_line_items` rows in Supabase; a tampered client price (manually edited in devtools) is ignored — the server total wins.

### M4 — AI Recommendation Engine
- `web/lib/openrouter.ts` + `/api/recommend` per [stage3-lld.md](stage3-lld.md) §5–6.
- `RecommendationCard` component wired into the Step1→Step2 transition per [stage3-flows.md](stage3-flows.md) §3.
- Checkpoint: recommendation shown for a phone number with prior orders; recommendation gracefully absent (no error UI) for a brand-new phone number and when `OPENROUTER_API_KEY` is temporarily invalidated to simulate an outage.

### M5 — Admin dashboard
- Supabase Auth login page + `admins` table gating per [stage3-lld.md](stage3-lld.md) §2 and [stage3-flows.md](stage3-flows.md) §4.
- `/api/admin/orders`, `/api/admin/orders/export`, `/api/admin/settings` (GET+PATCH).
- Dashboard UI: filters, revenue/top-pizza/busiest-hour tiles, CSV export button, settings editor.
- Checkpoint: log in as an `admins`-listed user, filter orders, export CSV, edit `discount_threshold`, place a new order, confirm the new threshold applied with no redeploy — the exact scenario the grader is expected to run.

### M6 — Deployment
- Vercel project connected to `web/` as root directory.
- Env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`) set in Vercel dashboard.
- Checkpoint: public Vercel URL completes the full order + admin flow against production Supabase.

### M7 — Docs + README close-out
- `web/README.md` (or a Stage 3 section in the root README): architecture diagram (reuse [stage3-system-design.md](stage3-system-design.md) §1), setup instructions (`supabase db push`, env vars, `npm run dev`), AI feature description + system prompt (verbatim from [stage3-lld.md](stage3-lld.md) §5) + model chosen + why, admin login instructions.
- `.env.example` committed with empty values and inline comments.
- Final full regression: `tests/test_core.py` (Stage 2) still passes unmodified; `web` vitest suite passes; production build succeeds (`npm run build`).

## Sequencing Notes

- M1 and M2 can run in parallel (schema work doesn't block the pure-function logic port).
- M3 depends on both M1 and M2.
- M4 and M5 both depend on M3 (M4 needs the Step1→Step2 transition to exist; M5 needs `orders`/`order_line_items` actually being written to have something to show).
- M6 can start as soon as M3 is stable enough to demo end-to-end, then absorb M4/M5 as they land — doesn't need to wait for everything.
- M7 is continuous documentation-as-you-go for the AI prompt and setup steps, formalized at the end.

## Verification (full checklist, consolidated from each milestone)

- [ ] `supabase db push` applies all migrations cleanly on a fresh read of the user's project.
- [ ] `cd web && npm test` — vitest suite passes (ported Stage 2 edge cases).
- [ ] `cd web && npm run build` — production build, no type errors.
- [ ] Full order placed via the deployed UI lands correctly in `orders` + `order_line_items`.
- [ ] Server ignores a client-tampered price/total (manual devtools test).
- [ ] Recommendation card appears for a phone number with history; silently absent for one without; silently absent when OpenRouter is unreachable.
- [ ] Admin login works only for an `admins`-listed email; a non-listed authenticated user is denied.
- [ ] Admin filters (date range, payment mode), summary tiles, and CSV export all return correct data.
- [ ] Editing `discount_threshold` (or any settings row) in the admin UI changes the very next order's bill, with no redeploy.
- [ ] `tests/test_core.py` (Stage 2, Python) still passes, unmodified.
- [ ] Public Vercel URL is live and walks through the entire flow without a crash on any input, mirroring Stage 2's zero-unhandled-exception bar.
