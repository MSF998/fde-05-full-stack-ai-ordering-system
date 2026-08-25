/**
 * Pricing engine — ported 1:1 from core/pizzaflow_core.py's compute_line
 * and compute_cart_bill (same discount/GST order: subtotal → discount →
 * post-discount → GST → total; every money value rounded to 2 decimals
 * at the point it's computed, same as the Python round(..., 2) calls).
 * See docs/stage3-lld.md §3.
 */
import type { Settings } from "./settings";

export type MenuItem = { id: string; name: string; price: number };
export type ToppingLine = { item: MenuItem; qty: number };

export type ComputedLine = {
  pizza: MenuItem;
  base: MenuItem;
  quantity: number;
  toppings: ToppingLine[];
  unitPrice: number;
  lineSubtotal: number;
};

export type Bill = {
  lines: ComputedLine[];
  totalQty: number;
  subtotal: number;
  discountApplied: boolean;
  discount: number;
  postDiscount: number;
  gst: number;
  finalTotal: number;
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Price breakdown for one pizza row.
 *
 * Topping cost model: topping price * topping qty is the per-unit cost,
 * then multiplied by the row's pizza quantity — e.g. quantity=3, Extra
 * Cheese qty=2 => 3 * 2 * extraCheesePrice, because each of the 3 pizzas
 * gets double cheese. Callers filter out qty === 0 toppings before calling.
 */
export function computeLine(
  pizza: MenuItem,
  base: MenuItem,
  quantity: number,
  toppings: ToppingLine[]
): ComputedLine {
  const toppingUnitCost = toppings.reduce((sum, t) => sum + t.item.price * t.qty, 0);
  const unitPrice = round2(pizza.price + base.price + toppingUnitCost);
  const lineSubtotal = round2(unitPrice * quantity);

  return { pizza, base, quantity, toppings, unitPrice, lineSubtotal };
}

/**
 * lines: computeLine() results, filtered to quantity > 0.
 *
 * Discount applied on the pre-GST subtotal once the TOTAL pizza count
 * across all lines reaches settings.discountThreshold. GST always
 * computed on the post-discount amount.
 */
export function computeCartBill(lines: ComputedLine[], settings: Settings): Bill {
  const totalQty = lines.reduce((sum, l) => sum + l.quantity, 0);
  const subtotal = round2(lines.reduce((sum, l) => sum + l.lineSubtotal, 0));

  const discountApplied = totalQty >= settings.discountThreshold;
  const discount = discountApplied ? round2(subtotal * settings.discountRate) : 0;
  const postDiscount = round2(subtotal - discount);

  const gst = round2(postDiscount * settings.gstRate);
  const finalTotal = round2(postDiscount + gst);

  return { lines, totalQty, subtotal, discountApplied, discount, postDiscount, gst, finalTotal };
}
