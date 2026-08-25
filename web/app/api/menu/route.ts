/**
 * GET /api/menu — public menu + current live settings snapshot.
 * See docs/stage3-lld.md §4.
 */
import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import { loadMenu } from "@/lib/pizzaflow/menu";
import { getSettings } from "@/lib/pizzaflow/settings";

export async function GET() {
  try {
    const client = createPublicClient();
    const [menu, settings] = await Promise.all([loadMenu(client), getSettings(client)]);

    return NextResponse.json({
      bases: menu.bases,
      pizzas: menu.pizzas,
      toppings: menu.toppings,
      settings,
    });
  } catch (err) {
    console.error("[/api/menu] failed:", err);
    return NextResponse.json(
      { error: "Menu is temporarily unavailable. Please try again in a moment." },
      { status: 500 }
    );
  }
}
