# SliceMatic — Stage 3 NFRs & Guardrails

Companion to [stage3-lld.md](stage3-lld.md). Non-functional requirements plus the specific guardrails that keep this system from failing the assignment's own bars: zero unhandled exceptions, no secret leakage, and a live-editable business rule that actually takes effect without a redeploy.

---

## 1. Reliability

| NFR | Requirement | Enforced by |
|---|---|---|
| NFR-06 | No unhandled exception under any input — including network failures, not just bad user input | Every API route wraps its body in try/catch and returns a structured `{ error }`, never a raw 500 with a stack trace (same discipline as `ui/app.py`'s per-step `try/except`) |
| NFR-11 | Supabase being briefly unreachable doesn't crash the ordering flow | `/api/menu` and `/api/orders` catch DB errors and surface a specific "menu unavailable, try again" / "order not saved, try again" message, matching Stage 2's `append_order` returning `(False, error)` instead of raising |
| NFR-12 | OpenRouter being down/slow never blocks or fails the order | `/api/recommend` has a hard timeout (documented in code, e.g. 6s) and fails open — see [stage3-hld.md](stage3-hld.md) §5 |
| NFR-13 | A malformed `settings` value never breaks pricing | Per-key fallback to the Stage 2 hardcoded default (§3 below) rather than `NaN` propagating into a bill |

## 2. Security

| NFR | Requirement | Enforced by |
|---|---|---|
| NFR-07 | Customer PII (name, phone) never readable by the public/anon role | No RLS policy grants anon access to `orders`/`order_line_items`; only the server-side service-role client reads them |
| NFR-08 | Secrets never reach the browser bundle | `SUPABASE_SERVICE_ROLE_KEY` and `OPENROUTER_API_KEY` are read only in server-side route handlers (`app/api/**/route.ts`), never in a `NEXT_PUBLIC_*` variable, never imported into a client component |
| NFR-14 | A customer can't fabricate their own bill total | Client-submitted prices are never trusted — `/api/orders` recomputes the entire bill server-side from `menu_items` + `settings` before insert |
| NFR-15 | Admin dashboard isn't accessible to any authenticated Supabase user, only actual admins | Every `/api/admin/*` route checks session **and** `admins` table membership server-side, not just "is logged in" |
| NFR-16 | Settings writes can't corrupt pricing (e.g. GST rate of 5, or a negative discount) | Server-side range validation in `PATCH /api/admin/settings`, see [stage3-lld.md](stage3-lld.md) §4 |

## 3. Fallback Defaults (settings)

If a `settings` row is missing, unparsable, or out of range, the system uses the Stage 2 default for that key and logs a server-side warning (not shown to the customer — matches Stage 2's menu-loader pattern of warning-but-not-crashing on a bad menu line):

| key | fallback |
|---|---|
| `discount_threshold` | `5` |
| `discount_rate` | `0.10` |
| `gst_rate` | `0.18` |
| `line_qty_max` | `10` |
| `total_qty_max` | `10` |
| `topping_qty_max` | `5` |

## 4. Performance

- `/api/menu` and `/api/orders` are simple, low-row-count queries against a single-outlet dataset — no pagination or caching layer needed at this scale (consistent with the Stage 1 PRD's own framing of "what breaks at 1,000+ orders" as a *future* concern, not a Stage 3 one).
- `/api/admin/orders` paginates once order volume could plausibly exceed a single page render (guard, not a hard requirement at launch scale — the outlet's own break-even model puts steady-state volume around 40–60 orders/day).
- AI recommendation timeout kept short (single-digit seconds) so it never becomes the slowest step in the ordering flow.

## 5. Cost Guardrails

- OpenRouter calls happen at most once per ordering session (after Step 1, not re-triggered per keystroke or per menu change).
- Model choice for the recommendation call is a small/cheap instruct model (final pick + rationale documented in the README, per rubric) — this is a short suggestion, not a task that needs a frontier model.
- No AI call exists in the admin dashboard or anywhere in the payment/confirmation path — the only OpenRouter usage in the whole system is the one recommendation call per new ordering session.

## 6. Data Privacy

- Name and phone are collected for the same reason as Stage 2 (order attribution, delivery contact) and stored in `orders`, readable only by admins and the server's own recommendation lookup — never exposed via any public endpoint.
- No data is sent to OpenRouter beyond order history summarised as item names + frequency (no raw phone number, no name) — the prompt only needs "what did this customer order before," not who they are.
- CSV export is admin-only (auth-gated), same access boundary as the dashboard itself.

## 7. Testability / Explainability

Directly answers the brief's demo requirements ("explain a randomly selected function," "justify a table's schema," "modify a live feature and show the result"):

- `web/lib/pizzaflow/*` is a 1:1 named port of `core/pizzaflow_core.py` (see [stage3-hld.md](stage3-hld.md) §1 mapping table) — anyone who can explain the Python can explain the TypeScript.
- Every table in the schema has a one-line "why this table exists" comment in the migration file (see [stage3-lld.md](stage3-lld.md) §1) and a paragraph in [stage3-system-design.md](stage3-system-design.md) §5.
- The live-editable-rule demo path is a single, traceable flow: admin form → `PATCH /api/admin/settings` → `settings` table row → next `/api/orders` read → bill. No caching layer or background job sits between the edit and its effect, so there's nothing to explain away as "it'll take a minute to propagate."

## 8. Testing Requirements

- `web/lib/pizzaflow/__tests__/*.test.ts` (vitest) ports the same edge cases already proven in `tests/test_core.py`: name/phone/quantity/payment edge cases, discount boundary (qty 4 vs 5), GST-on-post-discount, multi-line cart pricing.
- `tests/test_core.py` and the Gradio app are not modified by Stage 3 work and must continue to pass unchanged — verified as part of the build roadmap's final check.
- Manual verification checklist lives in [stage3-build-roadmap.md](stage3-build-roadmap.md) §Verification.

## 9. Accessibility (baseline)

- Form inputs (name, phone, quantity, payment mode) use proper `<label>` associations and native input types (`type="tel"` for phone, `type="number"` for quantities) so the browser's own validation UX and screen readers work without custom ARIA plumbing.
- Error messages are rendered adjacent to the field they apply to and are not conveyed by color alone (text + icon), consistent with Stage 2's `⚠️ {message}` pattern in `ui/app.py`.
- Not pursuing a full WCAG audit in this scope — noted here as a conscious scope boundary, not an oversight.
