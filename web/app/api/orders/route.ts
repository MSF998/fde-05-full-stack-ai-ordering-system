/**
 * POST /api/orders — validate, price, and persist one order. This is the
 * ONLY place an order's price is authoritative: client-submitted prices
 * are never trusted, everything is recomputed here from menu_items +
 * settings before insert. See docs/stage3-lld.md §4 and
 * docs/stage3-flows.md §2.
 */
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadMenu } from "@/lib/pizzaflow/menu";
import { getSettings } from "@/lib/pizzaflow/settings";
import {
  validateLineQuantity,
  validateName,
  validateOrderTotal,
  validatePaymentMode,
  validatePhone,
  validateToppingQuantity,
  paymentConfirmationMessage,
} from "@/lib/pizzaflow/validation";
import { computeCartBill, computeLine, type ComputedLine, type ToppingLine } from "@/lib/pizzaflow/pricing";

type IncomingLine = {
  pizzaId?: unknown;
  baseId?: unknown;
  quantity?: unknown;
  toppings?: { id?: unknown; qty?: unknown }[];
};

type IncomingBody = {
  name?: unknown;
  phone?: unknown;
  paymentMode?: unknown;
  lines?: IncomingLine[];
};

export async function POST(request: Request) {
  let body: IncomingBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const nameResult = validateName(typeof body.name === "string" ? body.name : null);
  if (!nameResult.ok) return NextResponse.json({ error: nameResult.message }, { status: 400 });

  const phoneResult = validatePhone(typeof body.phone === "string" ? body.phone : null);
  if (!phoneResult.ok) return NextResponse.json({ error: phoneResult.message }, { status: 400 });

  const paymentResult = validatePaymentMode(typeof body.paymentMode === "string" ? body.paymentMode : null);
  if (!paymentResult.ok) return NextResponse.json({ error: paymentResult.message }, { status: 400 });

  const admin = createAdminClient();

  let menu: Awaited<ReturnType<typeof loadMenu>>;
  const settings = await getSettings(admin);
  try {
    menu = await loadMenu(admin);
  } catch {
    return NextResponse.json({ error: "Menu is temporarily unavailable. Please try again in a moment." }, { status: 500 });
  }

  const incomingLines = Array.isArray(body.lines) ? body.lines : [];
  const computedLines: ComputedLine[] = [];

  for (const rawLine of incomingLines) {
    const qtyResult = validateLineQuantity(rawLine.quantity, settings);
    if (!qtyResult.ok) return NextResponse.json({ error: qtyResult.message }, { status: 400 });
    if (qtyResult.value === 0) continue; // this pizza row wasn't ordered

    const pizza = typeof rawLine.pizzaId === "string" ? menu.byId.get(rawLine.pizzaId) : undefined;
    const base = typeof rawLine.baseId === "string" ? menu.byId.get(rawLine.baseId) : undefined;
    if (!pizza || pizza.category !== "pizza") {
      return NextResponse.json({ error: "One of the pizzas in your cart is no longer available. Please rebuild your order." }, { status: 400 });
    }
    if (!base || base.category !== "base") {
      return NextResponse.json({ error: "One of the bases in your cart is no longer available. Please rebuild your order." }, { status: 400 });
    }

    const toppings: ToppingLine[] = [];
    for (const rawTopping of rawLine.toppings ?? []) {
      const toppingResult = validateToppingQuantity(rawTopping.qty, settings);
      if (!toppingResult.ok) return NextResponse.json({ error: `${pizza.name}: ${toppingResult.message}` }, { status: 400 });
      if (toppingResult.value === 0) continue;

      const item = typeof rawTopping.id === "string" ? menu.byId.get(rawTopping.id) : undefined;
      if (!item || item.category !== "topping") {
        return NextResponse.json({ error: `${pizza.name}: one of the selected toppings is no longer available.` }, { status: 400 });
      }
      toppings.push({ item, qty: toppingResult.value });
    }

    computedLines.push(computeLine(pizza, base, qtyResult.value, toppings));
  }

  const totalQty = computedLines.reduce((sum, l) => sum + l.quantity, 0);
  const totalResult = validateOrderTotal(totalQty, settings);
  if (!totalResult.ok) return NextResponse.json({ error: totalResult.message }, { status: 400 });

  const bill = computeCartBill(computedLines, settings);
  const confirmationMessage = paymentConfirmationMessage(paymentResult.value, bill.finalTotal);

  const { data: orderRow, error: orderError } = await admin
    .from("orders")
    .insert({
      customer_name: nameResult.value,
      phone: phoneResult.value,
      subtotal: bill.subtotal,
      discount: bill.discount,
      gst: bill.gst,
      final_total: bill.finalTotal,
      payment_mode: paymentResult.value,
    })
    .select("id")
    .single();

  if (orderError || !orderRow) {
    console.error("[/api/orders] order insert failed:", orderError);
    return NextResponse.json(
      { orderId: null, bill, confirmationMessage, error: "Order priced successfully, but could not be saved. Please try confirming again." },
      { status: 200 }
    );
  }

  const lineRows = bill.lines.map((line) => ({
    order_id: orderRow.id,
    pizza_item_id: line.pizza.id,
    base_item_id: line.base.id,
    quantity: line.quantity,
    unit_price: line.unitPrice,
    line_subtotal: line.lineSubtotal,
    toppings: line.toppings.map((t) => ({ item_id: t.item.id, name: t.item.name, price: t.item.price, qty: t.qty })),
  }));

  const { error: lineItemsError } = await admin.from("order_line_items").insert(lineRows);
  if (lineItemsError) {
    console.error("[/api/orders] order_line_items insert failed:", lineItemsError);
    return NextResponse.json(
      { orderId: null, bill, confirmationMessage, error: "Order priced successfully, but could not be saved. Please try confirming again." },
      { status: 200 }
    );
  }

  return NextResponse.json({ orderId: orderRow.id as string, bill, confirmationMessage });
}
