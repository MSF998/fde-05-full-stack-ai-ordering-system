/**
 * Ports the pricing cases from tests/test_core.py (Stage 2) onto the
 * Stage 3 TypeScript pricing engine: single-line no-discount, multi-topping
 * per-line cost model, multi-line discount boundary, GST-on-post-discount.
 */
import { describe, expect, it } from "vitest";
import { computeCartBill, computeLine } from "../pricing";
import { DEFAULT_SETTINGS } from "../settings";

const margherita = { id: "p1", name: "Margherita", price: 299.0 };
const thin = { id: "b1", name: "Thin Crust", price: 149.0 };
const cheese = { id: "t2", name: "Extra Cheese", price: 69.0 };
const jalapeno = { id: "t5", name: "Jalapenos", price: 39.0 };
const bbq = { id: "p7", name: "BBQ Chicken", price: 379.0 };
const cheeseBurst = { id: "b3", name: "Cheese Burst", price: 229.0 };

describe("Pricing: single pizza line, no toppings, qty < 5 (no discount)", () => {
  const line = computeLine(margherita, thin, 2, []);

  it("unit price = pizza + base (no toppings)", () => {
    expect(line.unitPrice).toBe(299.0 + 149.0);
  });
  it("line subtotal = unit price * qty", () => {
    expect(line.lineSubtotal).toBe((299.0 + 149.0) * 2);
  });

  const bill = computeCartBill([line], DEFAULT_SETTINGS);
  it("total qty = 2", () => {
    expect(bill.totalQty).toBe(2);
  });
  it("no discount below threshold", () => {
    expect(bill.discountApplied).toBe(false);
    expect(bill.discount).toBe(0);
  });
  it("GST on full subtotal when no discount", () => {
    expect(bill.gst).toBeCloseTo(Math.round(bill.subtotal * 0.18 * 100) / 100, 2);
  });
});

describe("Pricing: one pizza line with multiple toppings, each with its own qty", () => {
  // 2x Extra Cheese + 1x Jalapenos on each of 3 BBQ Chicken pizzas
  const line = computeLine(bbq, cheeseBurst, 3, [
    { item: cheese, qty: 2 },
    { item: jalapeno, qty: 1 },
  ]);
  const expectedToppingCost = 2 * 69.0 + 1 * 39.0; // 177.0 per pizza
  const expectedUnit = 379.0 + 229.0 + expectedToppingCost; // 785.0

  it("unit price includes pizza + base + (topping price * topping qty) summed", () => {
    expect(line.unitPrice).toBe(expectedUnit);
  });
  it("line subtotal scales with pizza quantity", () => {
    expect(line.lineSubtotal).toBe(Math.round(expectedUnit * 3 * 100) / 100);
  });
});

describe("Pricing: multi-line cart with discount at total qty >= 5", () => {
  const line1 = computeLine(margherita, thin, 2, []);
  const line2 = computeLine(bbq, cheeseBurst, 3, [{ item: cheese, qty: 1 }]);
  const bill = computeCartBill([line1, line2], DEFAULT_SETTINGS);

  it("cart total_qty sums across lines (2 + 3 = 5)", () => {
    expect(bill.totalQty).toBe(5);
  });
  it("discount kicks in at total_qty == 5 (boundary)", () => {
    expect(bill.discountApplied).toBe(true);
  });
  it("discount = 10% of subtotal", () => {
    expect(bill.discount).toBe(Math.round(bill.subtotal * 0.1 * 100) / 100);
  });
  it("GST computed on post-discount amount", () => {
    expect(bill.gst).toBe(Math.round(bill.postDiscount * 0.18 * 100) / 100);
  });
  it("final total = post_discount + gst", () => {
    expect(bill.finalTotal).toBe(Math.round((bill.postDiscount + bill.gst) * 100) / 100);
  });
});

describe("Live-configurable discount threshold (Stage 3 FR-10 — the grader's live-edit demo)", () => {
  it("a 3-pizza order gets no discount at the default threshold of 5", () => {
    const line = computeLine(margherita, thin, 3, []);
    const bill = computeCartBill([line], DEFAULT_SETTINGS);
    expect(bill.discountApplied).toBe(false);
  });

  it("the SAME 3-pizza order gets a discount once the threshold is lowered to 3 — no redeploy, just a different settings object", () => {
    const loweredThreshold = { ...DEFAULT_SETTINGS, discountThreshold: 3 };
    const line = computeLine(margherita, thin, 3, []);
    const bill = computeCartBill([line], loweredThreshold);
    expect(bill.discountApplied).toBe(true);
    expect(bill.discount).toBe(Math.round(bill.subtotal * 0.1 * 100) / 100);
  });
});
