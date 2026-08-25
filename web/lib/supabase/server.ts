/**
 * Server Supabase client bound to the current request's auth cookies.
 *
 * Used only where we need to know WHO is signed in (admin routes/pages
 * checking a Supabase Auth session) — not for order writes or history
 * reads, which use the service-role client in lib/supabase/admin.ts
 * instead. Runs with the anon key + the caller's session, so it is still
 * subject to RLS like any authenticated client would be.
 *
 * `cookies()` is async as of Next.js 15+ (still true in 16 — see
 * node_modules/next/dist/docs/01-app/03-api-reference/04-functions/cookies.md)
 * — this must only be called from a Server Component, Route Handler, or
 * Server Action.
 */
import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component that can't set cookies (no
            // active response to attach them to) — safe to ignore as long
            // as session refresh also happens somewhere with a response,
            // e.g. a Route Handler or Server Action.
          }
        },
      },
    }
  );
}
