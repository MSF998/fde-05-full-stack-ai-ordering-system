"use client";

type Props = {
  name: string;
  phone: string;
  error: string | null;
  onNameChange: (v: string) => void;
  onPhoneChange: (v: string) => void;
  onContinue: () => void;
};

export default function Step1Intake({ name, phone, error, onNameChange, onPhoneChange, onContinue }: Props) {
  return (
    <div className="flex flex-col gap-5">
      <div className="w-fit rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white">Step 1 of 5 — Your Details</div>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-navy">Full Name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="e.g. Shamika Sharma"
          className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-pink"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-navy">10-digit Mobile Number</span>
        <input
          type="tel"
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
          placeholder="e.g. 9876543210"
          className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-pink"
        />
      </label>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-brand-error">
          <span aria-hidden>⚠</span>
          <span>{error}</span>
        </div>
      )}

      <button
        onClick={onContinue}
        className="self-end rounded-lg bg-pink px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90"
      >
        Continue →
      </button>
    </div>
  );
}
