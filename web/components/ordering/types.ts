import type { MenuItem } from "@/lib/pizzaflow/pricing";
import type { Settings } from "@/lib/pizzaflow/settings";

export type MenuResponse = {
  bases: MenuItem[];
  pizzas: MenuItem[];
  toppings: MenuItem[];
  settings: Settings;
};

/** Per-pizza-row UI state. Raw strings, mirroring what a form control hands back — parsed/validated on submit, same split as Stage 2's Gradio callbacks vs core.pizzaflow_core validators. */
export type CartLineState = {
  baseId: string;
  quantity: string;
  toppingQty: Record<string, string>;
};

export type Recommendation = { pizza: string; topping: string; reason: string };

export type OrderingStep = "intake" | "recommend" | "cart" | "bill" | "payment" | "confirm";
