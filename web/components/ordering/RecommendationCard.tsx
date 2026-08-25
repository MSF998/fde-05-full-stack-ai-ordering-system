"use client";

import type { Recommendation } from "./types";

type Props = {
  /** null = still waiting on POST /api/recommend (see lib/openrouter.ts's 6s timeout — this skeleton is never shown longer than that). */
  recommendation: Recommendation | null | "loading";
  hasHistory: boolean;
  onContinue: () => void;
};

/**
 * Shown between Step 1 and Step 2. Continue is ALWAYS clickable, even
 * while still loading — this card only ever adds a moment of delight,
 * never a blocking step (NFR-12). If the AI call fails or times out, the
 * caller skips straight to Step 2 and this component is never rendered
 * at all — there is no "error" state to show here on purpose.
 */
export default function RecommendationCard({ recommendation, hasHistory, onContinue }: Props) {
  if (recommendation === "loading") {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-brand-border bg-brand-card p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-gray-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-pink" />
          Finding a suggestion…
        </div>
        <div className="h-4 w-4/5 animate-pulse rounded bg-gray-200" />
        <div className="h-4 w-3/5 animate-pulse rounded bg-gray-200" />
        <button onClick={onContinue} className="self-end text-sm font-semibold text-navy underline">
          Skip to menu →
        </button>
      </div>
    );
  }

  if (!recommendation) return null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-brand-border bg-brand-card p-5 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-navy uppercase">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="#C2185B">
          <path d="M12 2l2.09 6.26L20 9.27l-5 4.36L16.18 20 12 16.5 7.82 20 9 13.63l-5-4.36 5.91-1.01L12 2z" />
        </svg>
        {hasHistory ? "Just for you" : "A place to start"}
      </div>

      <span
        className={`w-fit rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
          hasHistory ? "bg-indigo-50 text-indigo-800" : "bg-pink/10 text-pink"
        }`}
      >
        {hasHistory ? "RETURNING CUSTOMER" : "FIRST-TIME CUSTOMER"}
      </span>

      <p className="text-sm leading-relaxed text-navy">
        Try <strong>{recommendation.pizza}</strong> with <strong>{recommendation.topping}</strong>. {recommendation.reason}
      </p>

      <div className="flex justify-end gap-2 pt-1">
        <button onClick={onContinue} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600">
          Dismiss
        </button>
        <button onClick={onContinue} className="rounded-lg bg-pink px-4 py-2 text-sm font-semibold text-white">
          Continue to menu →
        </button>
      </div>
    </div>
  );
}
