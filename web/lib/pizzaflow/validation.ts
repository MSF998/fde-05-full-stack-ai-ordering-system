/**
 * Input validation — ported 1:1 from core/pizzaflow_core.py's validate_*
 * functions (same rules, same error-message tone). See
 * docs/stage3-hld.md §1 for the module mapping and
 * docs/stage3-lld.md §3 for the signatures this implements.
 *
 * Every function returns a ValidationResult rather than throwing — same
 * "no unhandled exception on any input" discipline as Stage 2.
 */
import type { Settings } from "./settings";

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; message: string };

function ok<T>(value: T): ValidationResult<T> {
  return { ok: true, value };
}
function fail<T>(message: string): ValidationResult<T> {
  return { ok: false, message };
}

const NAME_MIN_LEN = 2;
const NAME_MAX_LEN = 40;
const NAME_RE = /^[A-Za-z ]+$/;

const PHONE_LEN = 10;
const PHONE_VALID_START = ["6", "7", "8", "9"];

const PAYMENT_MODES: Record<number, "Cash" | "Card" | "UPI"> = { 1: "Cash", 2: "Card", 3: "UPI" };

// ----------------------------------------------------------------------
// Strict integer parsing — mirrors parse_strict_int in core/pizzaflow_core.py.
// Accepts a clean whole-number string, or a JS number that is already a
// whole number (a decimal like 2.5 is rejected, matching the "reject
// decimals" rule from the assignment brief).
// ----------------------------------------------------------------------
const INT_RE = /^-?\d+$/;

export function parseStrictInt(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "boolean") return null;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || !Number.isInteger(raw)) return null;
    return raw;
  }
  const s = String(raw).trim();
  if (!INT_RE.test(s)) return null;
  return Number.parseInt(s, 10);
}

// ----------------------------------------------------------------------
// Customer intake
// ----------------------------------------------------------------------

export function validateName(raw: string | null | undefined): ValidationResult<string> {
  if (raw === null || raw === undefined) {
    return fail("Name cannot be empty. Please enter your name.");
  }
  const name = raw.trim();
  if (name === "") {
    return fail("Name cannot be empty or contain only spaces.");
  }
  if (!NAME_RE.test(name)) {
    return fail("Name must contain only letters and spaces (no numbers or symbols).");
  }
  if (name.length < NAME_MIN_LEN) {
    return fail(`Name must be at least ${NAME_MIN_LEN} characters long.`);
  }
  if (name.length > NAME_MAX_LEN) {
    return fail(`Name must be at most ${NAME_MAX_LEN} characters long.`);
  }
  return ok(name);
}

export function validatePhone(raw: string | null | undefined): ValidationResult<string> {
  if (raw === null || raw === undefined) {
    return fail("Phone number cannot be empty.");
  }
  const phone = raw.trim();
  if (phone === "") {
    return fail("Phone number cannot be empty.");
  }
  if (!/^\d+$/.test(phone)) {
    return fail("Phone number must contain only digits (no spaces, +91, or dashes).");
  }
  if (phone.length !== PHONE_LEN) {
    return fail(`Phone number must be exactly ${PHONE_LEN} digits (you entered ${phone.length}).`);
  }
  if (!PHONE_VALID_START.includes(phone[0])) {
    return fail("Phone number must start with 6, 7, 8, or 9 (Indian mobile format).");
  }
  return ok(phone);
}

// ----------------------------------------------------------------------
// Quantity validation
// ----------------------------------------------------------------------

/** Validates the quantity box on ONE pizza row. 0 is valid ("skip this pizza"). */
export function validateLineQuantity(raw: unknown, settings: Settings): ValidationResult<number> {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return fail("Quantity cannot be blank -- enter 0 if you don't want this pizza.");
  }
  const qty = parseStrictInt(raw);
  if (qty === null) {
    return fail('Quantity must be a whole number (like 0, 1, 2...) -- not text or a decimal.');
  }
  if (qty < 0) {
    return fail("Quantity cannot be negative.");
  }
  if (qty > settings.lineQtyMax) {
    return fail(`Maximum ${settings.lineQtyMax} of a single pizza per order. Please enter ${settings.lineQtyMax} or fewer.`);
  }
  return ok(qty);
}

/** Validates one topping's quantity for one pizza row. Blank means 0, not an error. */
export function validateToppingQuantity(raw: unknown, settings: Settings): ValidationResult<number> {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return ok(0);
  }
  const qty = parseStrictInt(raw);
  if (qty === null) {
    return fail("Topping quantity must be a whole number.");
  }
  if (qty < settings.toppingQtyMin) {
    return fail("Topping quantity cannot be negative.");
  }
  if (qty > settings.toppingQtyMax) {
    return fail(`Maximum ${settings.toppingQtyMax}x of a single topping per pizza.`);
  }
  return ok(qty);
}

/** Validates the SUM of every line's quantity for the whole cart. */
export function validateOrderTotal(totalQty: number, settings: Settings): ValidationResult<null> {
  if (totalQty < 1) {
    return fail("Your cart is empty -- set a quantity of 1 or more on at least one pizza.");
  }
  if (totalQty > settings.totalQtyMax) {
    return fail(
      `Maximum outlet capacity is ${settings.totalQtyMax} pizzas per order (kitchen throughput limit). Your cart currently totals ${totalQty} -- please reduce it.`
    );
  }
  return ok(null);
}

// ----------------------------------------------------------------------
// Payment
// ----------------------------------------------------------------------

export function validatePaymentMode(raw: string | null | undefined): ValidationResult<"Cash" | "Card" | "UPI"> {
  const text = raw === null || raw === undefined ? "" : String(raw).trim();
  if (text === "") {
    return fail("Please choose a payment mode: 1 (Cash), 2 (Card), or 3 (UPI).");
  }
  const idx = parseStrictInt(text);
  if (idx === null || !(idx in PAYMENT_MODES)) {
    return fail("Please choose 1 (Cash), 2 (Card), or 3 (UPI).");
  }
  return ok(PAYMENT_MODES[idx]);
}

export function paymentConfirmationMessage(mode: "Cash" | "Card" | "UPI", finalTotal: number): string {
  if (mode === "Cash") {
    return `Cash selected. Please keep ₹${finalTotal.toFixed(2)} ready -- your rider will collect it on delivery.`;
  }
  if (mode === "Card") {
    return `Card selected. ₹${finalTotal.toFixed(2)} will be charged on delivery via the rider's card machine.`;
  }
  return `UPI selected. Scan the QR code shown at delivery to pay ₹${finalTotal.toFixed(2)}.`;
}
