/**
 * Live-configurable business rules (Stage 3 FR-10).
 *
 * Same values as Stage 2's config/settings.py, but now read from the
 * `settings` table on every call — no caching — so an admin edit takes
 * effect on the very next request. If a row is missing or holds an
 * out-of-range value, the corresponding Stage 2 default is used instead
 * and a warning is logged server-side; pricing never sees NaN or a
 * negative/zero divisor. See docs/stage3-nfr-guardrails.md §3.
 */

export type Settings = {
  discountThreshold: number;
  discountRate: number;
  gstRate: number;
  lineQtyMax: number;
  totalQtyMax: number;
  toppingQtyMin: number;
  toppingQtyMax: number;
};

export const DEFAULT_SETTINGS: Settings = {
  discountThreshold: 5,
  discountRate: 0.1,
  gstRate: 0.18,
  lineQtyMax: 10,
  totalQtyMax: 10,
  toppingQtyMin: 0,
  toppingQtyMax: 5,
};

const KEY_MAP: { key: keyof Settings; column: string; validate: (n: number) => boolean }[] = [
  { key: "discountThreshold", column: "discount_threshold", validate: (n) => Number.isFinite(n) && n >= 0 },
  { key: "discountRate", column: "discount_rate", validate: (n) => Number.isFinite(n) && n > 0 && n < 1 },
  { key: "gstRate", column: "gst_rate", validate: (n) => Number.isFinite(n) && n > 0 && n < 1 },
  { key: "lineQtyMax", column: "line_qty_max", validate: (n) => Number.isFinite(n) && n > 0 },
  { key: "totalQtyMax", column: "total_qty_max", validate: (n) => Number.isFinite(n) && n > 0 },
  { key: "toppingQtyMin", column: "topping_qty_min", validate: (n) => Number.isFinite(n) && n >= 0 },
  { key: "toppingQtyMax", column: "topping_qty_max", validate: (n) => Number.isFinite(n) && n > 0 },
];

/** Minimal shape we need from a Supabase client — kept narrow so this module has no hard dependency on @supabase/supabase-js and is easy to unit test with a fake. */
export type SettingsTableClient = {
  from(table: "settings"): {
    select(columns: string): Promise<{ data: { key: string; value: string }[] | null; error: unknown }>;
  };
};

/**
 * Reads the `settings` table and returns a fully-populated Settings object,
 * falling back to DEFAULT_SETTINGS per-key on a missing row, a query error,
 * or a value that fails its range check.
 */
export async function getSettings(client: SettingsTableClient): Promise<Settings> {
  const result = await client.from("settings").select("key, value");

  const rowsByColumn = new Map<string, string>();
  if (!result.error && result.data) {
    for (const row of result.data) {
      rowsByColumn.set(row.key, row.value);
    }
  } else if (result.error) {
    console.warn("[pizzaflow/settings] settings query failed, using Stage 2 defaults:", result.error);
  }

  const settings = { ...DEFAULT_SETTINGS };

  for (const { key, column, validate } of KEY_MAP) {
    const raw = rowsByColumn.get(column);
    if (raw === undefined) continue;

    const parsed = Number(raw);
    if (validate(parsed)) {
      settings[key] = parsed;
    } else {
      console.warn(
        `[pizzaflow/settings] settings.${column} = ${JSON.stringify(raw)} is invalid, falling back to default ${DEFAULT_SETTINGS[key]}`
      );
    }
  }

  return settings;
}
