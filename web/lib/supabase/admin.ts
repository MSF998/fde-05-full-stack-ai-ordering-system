/**
 * Service-role Supabase client — full read/write, bypasses RLS entirely.
 *
 * This is the ONLY client allowed to touch orders, order_line_items, and
 * admins. It is imported exclusively from API route handlers
 * (app/api/**\/route.ts), never from a Server Component that could end up
 * in a client bundle, and never from anything under lib/pizzaflow (kept
 * pure/framework-agnostic there). The `server-only` import makes any
 * accidental client-side import a build-time error rather than a leaked
 * secret. See docs/stage3-system-design.md §1 (trust boundary) and
 * docs/stage3-nfr-guardrails.md NFR-08.
 */
import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Supabase service-role client is not configured — set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  return createSupabaseClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
