/**
 * Plain anon-key Supabase client for server-side reads of PUBLIC data only
 * (menu_items, settings) — no user session, no cookies, least-privilege:
 * this is the same access level a browser tab would have, used from a
 * Route Handler purely because the handler is already running server-side
 * and needs no cookie plumbing for a stateless read. For anything that
 * needs to bypass RLS (orders, order_line_items, admins), use
 * lib/supabase/admin.ts instead — never widen this client's usage.
 */
import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export function createPublicClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
