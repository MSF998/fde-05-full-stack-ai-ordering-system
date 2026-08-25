"use client";

const MODES: { value: "1" | "2" | "3"; label: string; help: string }[] = [
  { value: "1", label: "Cash", help: "Pay the rider on delivery" },
  { value: "2", label: "Card", help: "Rider's card machine on delivery" },
  { value: "3", label: "UPI", help: "Scan QR code on delivery" },
];

type Props = {
  value: string;
  error: string | null;
  submitting: boolean;
  onChange: (v: string) => void;
  onBack: () => void;
  onConfirm: () => void;
};

export default function Step4Payment({ value, error, submitting, onChange, onBack, onConfirm }: Props) {
  return (
    <div className="flex flex-col gap-5">
      <div className="w-fit rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white">Step 4 of 5 — Payment</div>
      <p className="text-sm text-gray-600">Choose how you&apos;d like to pay on delivery.</p>

      <div className="flex flex-wrap gap-4">
        {MODES.map((mode) => {
          const selected = value === mode.value;
          return (
            <button
              key={mode.value}
              onClick={() => onChange(mode.value)}
              className={`flex w-40 flex-col items-center gap-2 rounded-xl border-2 p-5 text-center ${
                selected ? "border-pink bg-pink/5" : "border-gray-200 bg-white"
              }`}
            >
              <span className={`text-sm font-semibold ${selected ? "text-pink" : "text-navy"}`}>{mode.label}</span>
              <span className="text-xs text-gray-500">{mode.help}</span>
            </button>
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
        <button
          onClick={onConfirm}
          disabled={submitting}
          className="rounded-lg bg-pink px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {submitting ? "Confirming…" : "Confirm Payment"}
        </button>
      </div>
    </div>
  );
}
