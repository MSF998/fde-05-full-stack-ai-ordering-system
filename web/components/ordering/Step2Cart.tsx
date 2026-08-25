"use client";

import type { MenuItem } from "@/lib/pizzaflow/pricing";
import type { Settings } from "@/lib/pizzaflow/settings";
import type { CartLineState } from "./types";

type Props = {
  pizzas: MenuItem[];
  bases: MenuItem[];
  toppings: MenuItem[];
  settings: Settings;
  lines: Record<string, CartLineState>;
  error: string | null;
  onLineChange: (pizzaId: string, patch: Partial<CartLineState>) => void;
  onToppingChange: (pizzaId: string, toppingId: string, value: string) => void;
  onBack: () => void;
  onContinue: () => void;
};

export default function Step2Cart({
  pizzas,
  bases,
  toppings,
  settings,
  lines,
  error,
  onLineChange,
  onToppingChange,
  onBack,
  onContinue,
}: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="w-fit rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white">Step 2 of 5 — Build Your Order</div>
      <p className="max-w-2xl text-sm text-gray-600">
        Set a quantity on any pizza you want. Pick its base and add toppings (with their own quantity) as you like. Leave quantity at 0 to skip a pizza.
      </p>

      <div className="flex flex-col gap-4">
        {pizzas.map((pizza) => {
          const line = lines[pizza.id] ?? { baseId: bases[0]?.id ?? "", quantity: "0", toppingQty: {} };
          return (
            <div key={pizza.id} className="rounded-2xl border border-brand-border bg-brand-card p-4">
              <div className="mb-3 text-[15px] font-bold text-navy">
                {pizza.name} — ₹{pizza.price.toFixed(2)} base pizza price
              </div>

              <div className="mb-3 flex flex-wrap gap-4">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-gray-500">Base / Crust</span>
                  <select
                    value={line.baseId}
                    onChange={(e) => onLineChange(pizza.id, { baseId: e.target.value })}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  >
                    {bases.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} — ₹{b.price.toFixed(2)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-gray-500">Quantity</span>
                  <input
                    type="number"
                    min={0}
                    max={settings.lineQtyMax}
                    value={line.quantity}
                    onChange={(e) => onLineChange(pizza.id, { quantity: e.target.value })}
                    className="w-24 rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <details className="border-t border-gray-100 pt-2">
                <summary className="cursor-pointer text-xs font-semibold text-navy">
                  Toppings for {pizza.name} (optional, quantity each)
                </summary>
                <div className="mt-3 flex flex-wrap gap-3">
                  {toppings.map((topping) => (
                    <label key={topping.id} className="flex w-36 flex-col gap-1 rounded-lg border border-gray-200 p-2 text-xs">
                      <span>
                        {topping.name} (+₹{topping.price.toFixed(2)})
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={settings.toppingQtyMax}
                        value={line.toppingQty[topping.id] ?? ""}
                        onChange={(e) => onToppingChange(pizza.id, topping.id, e.target.value)}
                        className="rounded border border-gray-300 px-2 py-1"
                      />
                    </label>
                  ))}
                </div>
              </details>
            </div>
          );
        })}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-brand-error">
          <span aria-hidden>⚠</span>
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-between pt-1">
        <button onClick={onBack} className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm text-navy">
          ← Back
        </button>
        <button onClick={onContinue} className="rounded-lg bg-pink px-6 py-2.5 text-sm font-semibold text-white">
          Review Bill →
        </button>
      </div>
    </div>
  );
}
