"use client";

import { useEffect, useState } from "react";
import Step1Intake from "@/components/ordering/Step1Intake";
import RecommendationCard from "@/components/ordering/RecommendationCard";
import Step2Cart from "@/components/ordering/Step2Cart";
import Step3Bill from "@/components/ordering/Step3Bill";
import Step4Payment from "@/components/ordering/Step4Payment";
import Step5Confirm from "@/components/ordering/Step5Confirm";
import type { CartLineState, MenuResponse, OrderingStep, Recommendation } from "@/components/ordering/types";
import { computeCartBill, computeLine, type Bill, type ToppingLine } from "@/lib/pizzaflow/pricing";
import { validateLineQuantity, validateName, validateOrderTotal, validatePhone, validateToppingQuantity } from "@/lib/pizzaflow/validation";

function initialLines(menu: MenuResponse): Record<string, CartLineState> {
  const lines: Record<string, CartLineState> = {};
  for (const pizza of menu.pizzas) {
    lines[pizza.id] = { baseId: menu.bases[0]?.id ?? "", quantity: "0", toppingQty: {} };
  }
  return lines;
}

export default function OrderingPage() {
  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [menuError, setMenuError] = useState<string | null>(null);

  const [step, setStep] = useState<OrderingStep>("intake");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [intakeError, setIntakeError] = useState<string | null>(null);

  const [recommendation, setRecommendation] = useState<Recommendation | null | "loading">(null);
  const [hasHistory, setHasHistory] = useState(false);

  const [lines, setLines] = useState<Record<string, CartLineState>>({});
  const [cartError, setCartError] = useState<string | null>(null);

  const [bill, setBill] = useState<Bill | null>(null);

  const [paymentMode, setPaymentMode] = useState("");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [orderId, setOrderId] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/menu")
      .then((r) => r.json())
      .then((data: MenuResponse & { error?: string }) => {
        if (data.error) {
          setMenuError(data.error);
          return;
        }
        setMenu(data);
        setLines(initialLines(data));
      })
      .catch(() => setMenuError("Could not reach SliceMatic. Please check your connection and reload."));
  }, []);

  function handleIntakeContinue() {
    const nameResult = validateName(name);
    if (!nameResult.ok) return setIntakeError(nameResult.message);
    const phoneResult = validatePhone(phone);
    if (!phoneResult.ok) return setIntakeError(phoneResult.message);

    setIntakeError(null);
    setStep("recommend");
    setRecommendation("loading");

    fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: phoneResult.value }),
    })
      .then((r) => r.json())
      .then((data: { recommendation: Recommendation | null; hasHistory: boolean }) => {
        setHasHistory(data.hasHistory);
        setRecommendation((current) => {
          // Fail-open: a null recommendation is never shown — skip straight
          // to the cart as if the AI step didn't exist (NFR-12).
          if (!data.recommendation) {
            setStep((s) => (s === "recommend" ? "cart" : s));
            return null;
          }
          return current === "loading" || current === null ? data.recommendation : current;
        });
      })
      .catch(() => {
        setRecommendation(null);
        setStep((s) => (s === "recommend" ? "cart" : s));
      });
  }

  function handleLineChange(pizzaId: string, patch: Partial<CartLineState>) {
    setLines((prev) => ({ ...prev, [pizzaId]: { ...prev[pizzaId], ...patch } }));
  }
  function handleToppingChange(pizzaId: string, toppingId: string, value: string) {
    setLines((prev) => ({
      ...prev,
      [pizzaId]: { ...prev[pizzaId], toppingQty: { ...prev[pizzaId].toppingQty, [toppingId]: value } },
    }));
  }

  function handleCartContinue() {
    if (!menu) return;
    const settings = menu.settings;
    const computedLines = [];

    for (const pizza of menu.pizzas) {
      const line = lines[pizza.id];
      const qtyResult = validateLineQuantity(line.quantity, settings);
      if (!qtyResult.ok) return setCartError(`${pizza.name}: ${qtyResult.message}`);
      if (qtyResult.value === 0) continue;

      const base = menu.bases.find((b) => b.id === line.baseId) ?? menu.bases[0];
      const toppings: ToppingLine[] = [];
      for (const topping of menu.toppings) {
        const raw = line.toppingQty[topping.id];
        const toppingResult = validateToppingQuantity(raw, settings);
        if (!toppingResult.ok) return setCartError(`${pizza.name} / ${topping.name}: ${toppingResult.message}`);
        if (toppingResult.value > 0) toppings.push({ item: topping, qty: toppingResult.value });
      }

      computedLines.push(computeLine(pizza, base, qtyResult.value, toppings));
    }

    const totalQty = computedLines.reduce((sum, l) => sum + l.quantity, 0);
    const totalResult = validateOrderTotal(totalQty, settings);
    if (!totalResult.ok) return setCartError(totalResult.message);

    setCartError(null);
    setBill(computeCartBill(computedLines, settings));
    setStep("bill");
  }

  async function handlePaymentConfirm() {
    if (!menu) return;
    setSubmitting(true);
    setPaymentError(null);

    const payload = {
      name,
      phone,
      paymentMode,
      lines: menu.pizzas.map((pizza) => {
        const line = lines[pizza.id];
        return {
          pizzaId: pizza.id,
          baseId: line.baseId,
          quantity: line.quantity,
          toppings: menu.toppings.map((t) => ({ id: t.id, qty: line.toppingQty[t.id] ?? "0" })),
        };
      }),
    };

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setPaymentError(data.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }

      setOrderId(data.orderId ?? null);
      setConfirmationMessage(data.confirmationMessage ?? "");
      setSaveError(data.orderId ? null : (data.error ?? null));
      setStep("confirm");
    } catch {
      setPaymentError("Could not reach SliceMatic. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleRestart() {
    if (!menu) return;
    setStep("intake");
    setName("");
    setPhone("");
    setIntakeError(null);
    setRecommendation(null);
    setHasHistory(false);
    setLines(initialLines(menu));
    setCartError(null);
    setBill(null);
    setPaymentMode("");
    setPaymentError(null);
    setOrderId(null);
    setConfirmationMessage("");
    setSaveError(null);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 bg-brand-bg px-6 py-10">
      <div>
        <h1 className="text-2xl font-bold text-navy">🍕 SliceMatic Ordering System</h1>
        <p className="text-sm text-gray-500">New Ashok Nagar, Delhi</p>
      </div>

      {menuError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-brand-error">{menuError}</div>
      )}

      {!menu && !menuError && <p className="text-sm text-gray-500">Loading menu…</p>}

      {menu && (
        <>
          {step === "intake" && (
            <Step1Intake
              name={name}
              phone={phone}
              error={intakeError}
              onNameChange={setName}
              onPhoneChange={setPhone}
              onContinue={handleIntakeContinue}
            />
          )}

          {step === "recommend" && (
            <RecommendationCard recommendation={recommendation} hasHistory={hasHistory} onContinue={() => setStep("cart")} />
          )}

          {step === "cart" && (
            <Step2Cart
              pizzas={menu.pizzas}
              bases={menu.bases}
              toppings={menu.toppings}
              settings={menu.settings}
              lines={lines}
              error={cartError}
              onLineChange={handleLineChange}
              onToppingChange={handleToppingChange}
              onBack={() => setStep("intake")}
              onContinue={handleCartContinue}
            />
          )}

          {step === "bill" && bill && (
            <Step3Bill bill={bill} settings={menu.settings} onBack={() => setStep("cart")} onContinue={() => setStep("payment")} />
          )}

          {step === "payment" && (
            <Step4Payment
              value={paymentMode}
              error={paymentError}
              submitting={submitting}
              onChange={setPaymentMode}
              onBack={() => setStep("bill")}
              onConfirm={handlePaymentConfirm}
            />
          )}

          {step === "confirm" && (
            <Step5Confirm confirmationMessage={confirmationMessage} orderId={orderId} saveError={saveError} onRestart={handleRestart} />
          )}
        </>
      )}
    </main>
  );
}
