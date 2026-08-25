/**
 * Ports the edge cases from tests/test_core.py (Stage 2) onto the Stage 3
 * TypeScript validators. Same 8 required edge cases, same boundary checks.
 */
import { describe, expect, it } from "vitest";
import {
  parseStrictInt,
  validateLineQuantity,
  validateName,
  validateOrderTotal,
  validatePaymentMode,
  validatePhone,
  validateToppingQuantity,
} from "../validation";
import { DEFAULT_SETTINGS } from "../settings";

describe("Edge case 1: name with only spaces", () => {
  it("rejects spaces-only name", () => {
    expect(validateName("    ").ok).toBe(false);
  });
  it("accepts a normal name", () => {
    const result = validateName("Shamika");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe("Shamika");
  });
  it("rejects a name with digits", () => {
    expect(validateName("Shamika123").ok).toBe(false);
  });
});

describe("Edge case 2: phone, 10 digits but starts with 1", () => {
  it("rejects phone starting with 1", () => {
    const result = validatePhone("1234567890");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("6, 7, 8, or 9");
  });
  it("accepts a valid phone", () => {
    const result = validatePhone("9876543210");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe("9876543210");
  });
});

describe("Edge case 3: per-row quantity 11 rejected; row qty 0 valid; order-total empty/over-cap rejected", () => {
  it("rejects line quantity 11 (above per-pizza cap of 10)", () => {
    expect(validateLineQuantity("11", DEFAULT_SETTINGS).ok).toBe(false);
  });
  it("accepts line quantity 0 (skip this pizza)", () => {
    const result = validateLineQuantity("0", DEFAULT_SETTINGS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(0);
  });
  it("rejects negative line quantity", () => {
    expect(validateLineQuantity("-3", DEFAULT_SETTINGS).ok).toBe(false);
  });
  it("accepts line quantity 5", () => {
    const result = validateLineQuantity("5", DEFAULT_SETTINGS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(5);
  });
  it("rejects an empty cart (total = 0)", () => {
    expect(validateOrderTotal(0, DEFAULT_SETTINGS).ok).toBe(false);
  });
  it("rejects a cart total of 11 (exceeds 10-pizza capacity)", () => {
    const result = validateOrderTotal(11, DEFAULT_SETTINGS);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message.toLowerCase()).toMatch(/capacity|10/);
  });
  it("accepts a cart total of 10 (at the cap)", () => {
    expect(validateOrderTotal(10, DEFAULT_SETTINGS).ok).toBe(true);
  });
  it("accepts a cart total of 5 (discount boundary)", () => {
    expect(validateOrderTotal(5, DEFAULT_SETTINGS).ok).toBe(true);
  });
});

describe("Edge case 7: non-integer quantity", () => {
  it("rejects 'three'", () => {
    expect(validateLineQuantity("three", DEFAULT_SETTINGS).ok).toBe(false);
  });
  it("rejects '2.5'", () => {
    expect(validateLineQuantity("2.5", DEFAULT_SETTINGS).ok).toBe(false);
  });
  it("accepts a whole-number float 2.0 as int 2 (Number input, not string)", () => {
    const result = validateLineQuantity(2.0, DEFAULT_SETTINGS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(2);
  });
  it("rejects a decimal float 2.5", () => {
    expect(validateLineQuantity(2.5, DEFAULT_SETTINGS).ok).toBe(false);
  });
  it("accepts float 0.0 (means skip)", () => {
    const result = validateLineQuantity(0.0, DEFAULT_SETTINGS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(0);
  });
  it("accepts topping float 3.0 as int 3", () => {
    const result = validateToppingQuantity(3.0, DEFAULT_SETTINGS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(3);
  });
});

describe("Edge case 6: empty input at every prompt", () => {
  it("rejects empty name", () => {
    expect(validateName("").ok).toBe(false);
  });
  it("rejects empty phone", () => {
    expect(validatePhone("").ok).toBe(false);
  });
  it("rejects empty line quantity", () => {
    expect(validateLineQuantity("", DEFAULT_SETTINGS).ok).toBe(false);
  });
  it("rejects empty payment selection", () => {
    expect(validatePaymentMode("").ok).toBe(false);
  });
  it("treats empty topping quantity as 0, not an error", () => {
    const result = validateToppingQuantity("", DEFAULT_SETTINGS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(0);
  });
});

describe("Topping quantity validation", () => {
  it("accepts topping qty 2", () => {
    const result = validateToppingQuantity("2", DEFAULT_SETTINGS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(2);
  });
  it("rejects topping qty 6 (above max of 5)", () => {
    expect(validateToppingQuantity("6", DEFAULT_SETTINGS).ok).toBe(false);
  });
  it("rejects negative topping qty", () => {
    expect(validateToppingQuantity("-1", DEFAULT_SETTINGS).ok).toBe(false);
  });
  it("rejects non-numeric topping qty", () => {
    expect(validateToppingQuantity("two", DEFAULT_SETTINGS).ok).toBe(false);
  });
});

describe("Payment mode validation", () => {
  it("rejects payment mode 4", () => {
    expect(validatePaymentMode("4").ok).toBe(false);
  });
  it("accepts payment mode 2 (Card)", () => {
    const result = validatePaymentMode("2");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe("Card");
  });
});

describe("Live-configurable settings change validator behaviour (Stage 3 FR-10)", () => {
  it("honours a lowered discount threshold's downstream quantity caps unaffected, and a raised line cap", () => {
    const looser = { ...DEFAULT_SETTINGS, lineQtyMax: 20 };
    const result = validateLineQuantity("15", looser);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(15);
    // same input still rejected under the default (stricter) settings
    expect(validateLineQuantity("15", DEFAULT_SETTINGS).ok).toBe(false);
  });
});

describe("parseStrictInt", () => {
  it("rejects null/undefined/booleans", () => {
    expect(parseStrictInt(null)).toBeNull();
    expect(parseStrictInt(undefined)).toBeNull();
    expect(parseStrictInt(true)).toBeNull();
  });
  it("accepts whole numbers and clean digit strings", () => {
    expect(parseStrictInt(7)).toBe(7);
    expect(parseStrictInt("7")).toBe(7);
    expect(parseStrictInt(" 7 ")).toBe(7);
  });
  it("rejects decimals and non-numeric text", () => {
    expect(parseStrictInt(2.5)).toBeNull();
    expect(parseStrictInt("2.5")).toBeNull();
    expect(parseStrictInt("three")).toBeNull();
  });
});
