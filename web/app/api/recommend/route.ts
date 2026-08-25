/**
 * POST /api/recommend — AI Recommendation Engine (Option A). Always
 * responds 200 with { recommendation: ... | null } — never an error
 * status for a plain "no suggestion this time." See docs/stage3-lld.md §4-5
 * and docs/stage3-flows.md §3.
 */
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadMenu } from "@/lib/pizzaflow/menu";
import { getRecommendation, type OrderHistorySummary } from "@/lib/openrouter";

const HISTORY_LIMIT = 10;

type ToppingJson = { item_id: string; name: string; price: number; qty: number };

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { phone?: unknown };
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    if (!phone) {
      return NextResponse.json({ recommendation: null });
    }

    const admin = createAdminClient();

    const [menu, history] = await Promise.all([loadMenu(admin), loadOrderHistory(admin, phone)]);

    const recommendation = await getRecommendation(history, {
      pizzas: menu.pizzas.map((p) => p.name),
      toppings: menu.toppings.map((t) => t.name),
    });

    // hasHistory lets the UI badge the card "returning customer" vs
    // "first-time customer" (see the wireframe's two card variants) without
    // guessing from the recommendation text itself.
    return NextResponse.json({ recommendation, hasHistory: history.length > 0 });
  } catch (err) {
    // Fail-open per NFR-12 — a broken request body, a DB hiccup, anything:
    // the customer just doesn't see a recommendation card this time.
    console.warn("[/api/recommend] failed, returning null recommendation:", err);
    return NextResponse.json({ recommendation: null, hasHistory: false });
  }
}

async function loadOrderHistory(
  admin: ReturnType<typeof createAdminClient>,
  phone: string
): Promise<OrderHistorySummary> {
  const { data: orders } = await admin
    .from("orders")
    .select("id")
    .eq("phone", phone)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);

  const orderIds = (orders ?? []).map((o) => o.id as string);
  if (orderIds.length === 0) return [];

  const { data: lines } = await admin
    .from("order_line_items")
    .select("pizza_item_id, base_item_id, toppings")
    .in("order_id", orderIds);

  if (!lines || lines.length === 0) return [];

  const itemIds = new Set<string>();
  for (const line of lines) {
    itemIds.add(line.pizza_item_id as string);
    itemIds.add(line.base_item_id as string);
  }

  const { data: items } = await admin.from("menu_items").select("id, name").in("id", Array.from(itemIds));
  const nameById = new Map((items ?? []).map((i) => [i.id as string, i.name as string]));

  return lines.map((line) => ({
    pizzaName: nameById.get(line.pizza_item_id as string) ?? "a pizza",
    baseName: nameById.get(line.base_item_id as string) ?? "a base",
    toppingNames: ((line.toppings as ToppingJson[] | null) ?? []).map((t) => t.name),
  }));
}
