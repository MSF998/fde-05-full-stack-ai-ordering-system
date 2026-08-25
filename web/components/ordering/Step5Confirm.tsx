"use client";

type Props = {
  confirmationMessage: string;
  orderId: string | null;
  saveError: string | null;
  onRestart: () => void;
};

export default function Step5Confirm({ confirmationMessage, orderId, saveError, onRestart }: Props) {
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <div
        className={`flex w-fit items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white ${
          orderId ? "bg-brand-success" : "bg-orange-500"
        }`}
      >
        {orderId ? "Order Confirmed" : "Order Priced — Not Saved"}
      </div>

      <div
        className={`flex h-22 w-22 items-center justify-center rounded-full ${orderId ? "bg-green-50" : "bg-orange-50"}`}
      >
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={orderId ? "#27ae60" : "#e67e22"} strokeWidth="2.4">
          <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <p className="max-w-md text-sm leading-relaxed text-navy">{confirmationMessage}</p>

      {saveError && (
        <div className="max-w-md rounded-lg border border-orange-200 bg-orange-50 px-3 py-2.5 text-sm text-orange-700">
          {saveError}
        </div>
      )}

      {orderId && (
        <div className="rounded border border-brand-border bg-white px-3 py-1.5 font-mono text-xs text-gray-500">
          Order #{orderId.slice(0, 8).toUpperCase()}
        </div>
      )}

      <button onClick={onRestart} className="mt-2 rounded-lg bg-pink px-6 py-2.5 text-sm font-semibold text-white">
        Place Another Order
      </button>
    </div>
  );
}
