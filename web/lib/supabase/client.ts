/**
 * Browser Supabase client — anon key only.
 *
 * RLS restricts this key to reading active menu_items and settings (see
 * supabase/migrations/20260825120000_stage3_schema.sql). It must never be
 * used to read/write orders, order_line_items, or admins — those go through
 * server-side routes using lib/supabase/admin.ts instead.
 */
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
