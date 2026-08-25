"use client";

import type { Bill } from "@/lib/pizzaflow/pricing";
import type { Settings } from "@/lib/pizzaflow/settings";

type Props = {
  bill: Bill;
  settings: Settings;
  onBack: () => void;
  onContinue: () => void;
};

export default function Step3Bill({ bill, settings, onBack, onContinue }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="w-fit rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white">Step 3 of 5 — Your Bill</div>

      <div className="overflow-x-auto rounded-xl border border-brand-border bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-brand-border text-left text-[11px] tracking-wide text-gray-500 uppercase">
              <th className="px-3.5 py-2.5">Pizza</th>
              <th className="px-3.5 py-2.5">Base · Toppings</th>
              <th className="px-3.5 py-2.5">Qty</th>
              <th className="px-3.5 py-2.5 text-right">Unit Price</th>
              <th className="px-3.5 py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {bill.lines.map((line, i) => (
              <tr key={i} className="border-b border-gray-100">
                <td className="px-3.5 py-3">{line.pizza.name}</td>
                <td className="px-3.5 py-3">
                  {line.base.name}
                  {line.toppings.length > 0
                    ? ` · ${line.toppings.map((t) => `${t.item.name} x${t.qty}`).join(", ")}`
                    : " · (no toppings)"}
                </td>
                <td className="px-3.5 py-3">{line.quantity}</td>
                <td className="px-3.5 py-3 text-right">₹{line.unitPrice.toFixed(2)}</td>
                <td className="px-3.5 py-3 text-right">₹{line.lineSubtotal.toFixed(2)}</td>
              </tr>
            ))}
            <tr className="border-b border-gray-100 font-semibold">
              <td colSpan={3} />
              <td className="px-3.5 py-3 text-right text-gray-500">Cart Subtotal</td>
              <td className="px-3.5 py-3 text-right">₹{bill.subtotal.toFixed(2)}</td>
            </tr>
            <tr className="border-b border-gray-100 font-semibold">
              <td colSpan={3} />
              <td className={`px-3.5 py-3 text-right ${bill.discountApplied ? "text-brand-success" : "text-gray-400"}`}>
                {bill.discountApplied
                  ? `Discount (${(settings.discountRate * 100).toFixed(0)}%, ${bill.totalQty} pizzas ≥ ${settings.discountThreshold})`
                  : `Discount (${bill.totalQty} pizzas < ${settings.discountThreshold}, none applied)`}
              </td>
              <td className={`px-3.5 py-3 text-right ${bill.discountApplied ? "text-brand-success" : "text-gray-400"}`}>
                {bill.discountApplied ? `-₹${bill.discount.toFixed(2)}` : "₹0.00"}
              </td>
            </tr>
            <tr className="border-b border-gray-100 font-semibold">
              <td colSpan={3} />
              <td className="px-3.5 py-3 text-right text-gray-500">Post-Discount Subtotal</td>
              <td className="px-3.5 py-3 text-right">₹{bill.postDiscount.toFixed(2)}</td>
            </tr>
            <tr className="font-semibold">
              <td colSpan={3} />
              <td className="px-3.5 py-3 text-right text-orange-600">GST @ {(settings.gstRate * 100).toFixed(0)}%</td>
              <td className="px-3.5 py-3 text-right">₹{bill.gst.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-pink px-5 py-4 text-white">
        <span className="text-sm font-semibold tracking-wide">FINAL PAYABLE</span>
        <span className="text-2xl font-bold">₹{bill.finalTotal.toFixed(2)}</span>
      </div>

      <div className="flex justify-between pt-1">
        <button onClick={onBack} className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm text-navy">
          ← Back to cart
        </button>
        <button onClick={onContinue} className="rounded-lg bg-pink px-6 py-2.5 text-sm font-semibold text-white">
          Proceed to Payment →
        </button>
      </div>
    </div>
  );
}
