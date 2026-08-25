/**
 * Menu loading — Stage 3 equivalent of core/pizzaflow_core.py's
 * load_menu_file/load_all_menus, except the source is the menu_items
 * table instead of data/*.txt (see docs/stage3-prd.md FR-09). Kept
 * framework-light: takes any client with `.from('menu_items').select()`.
 */
import type { MenuItem } from "./pricing";

export type MenuRow = {
  id: string;
  category: "base" | "pizza" | "topping";
  name: string;
  price: number;
  active: boolean;
};

// See lib/pizzaflow/settings.ts for why this is typed against SupabaseClient
// directly rather than a narrow structural interface (TS2589).
import type { SupabaseClient } from "@supabase/supabase-js";
export type MenuTableClient = SupabaseClient;

export type Menu = {
  bases: MenuItem[];
  pizzas: MenuItem[];
  toppings: MenuItem[];
  /** All active items keyed by id, for O(1) server-side price lookups when pricing an incoming order. */
  byId: Map<string, MenuItem & { category: MenuRow["category"] }>;
};

export async function loadMenu(client: MenuTableClient): Promise<Menu> {
  const { data, error } = await client.from("menu_items").select("id, category, name, price, active").eq("active", true);

  if (error) {
    console.error("[pizzaflow/menu] menu_items query failed:", error);
    throw new Error("Menu is temporarily unavailable. Please try again in a moment.");
  }

  const rows = data ?? [];
  const bases: MenuItem[] = [];
  const pizzas: MenuItem[] = [];
  const toppings: MenuItem[] = [];
  const byId = new Map<string, MenuItem & { category: MenuRow["category"] }>();

  for (const row of rows) {
    const item: MenuItem = { id: row.id, name: row.name, price: Number(row.price) };
    byId.set(row.id, { ...item, category: row.category });
    if (row.category === "base") bases.push(item);
    else if (row.category === "pizza") pizzas.push(item);
    else if (row.category === "topping") toppings.push(item);
  }

  return { bases, pizzas, toppings, byId };
}
