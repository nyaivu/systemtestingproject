import { describe, expect, it } from "vitest";
import { Cart } from "../src/cart.js";
import { PaymentError } from "../src/errors.js";
import {
  changeBreakdown,
  payCard,
  payCash,
  splitPay,
  toCents,
} from "../src/payment.js";
import { calculateTotals } from "../src/pricing.js";
import { COFFEE, MILK, TODAY } from "./fixtures.js";
describe("change due", () => {
  const TOTAL = 1064;
  it("exact payment -> zero change", () => {
    expect(payCash(TOTAL, 1064)).toBe(0);
  });
  it("one cent short is rejected", () => {
    expect(() => payCash(TOTAL, 1063)).toThrow(/short by 1/);
  });
  it("one cent over is accepted", () => {
    expect(payCash(TOTAL, 1065)).toBe(1);
  });
  it("round number tender", () => {
    expect(payCash(TOTAL, 2000)).toBe(936);
  });
  it("zero and negative tender rejected", () => {
    expect(() => payCash(TOTAL, 0)).toThrow(PaymentError);
    expect(() => payCash(TOTAL, -500)).toThrow(PaymentError);
  });
  it("free total fully covered by any cash", () => {
    expect(payCash(0, 100)).toBe(100);
  });
});
describe("change breakdown", () => {
  it("greedy USD split of 936", () => {
    expect(changeBreakdown(936)).toEqual({
      "$5": 1, "$1": 4, quarter: 1, dime: 1, penny: 1,
    });
  });
  it("zero change -> empty object", () => {
    expect(changeBreakdown(0)).toEqual({});
  });
  it("one penny", () => {
    expect(changeBreakdown(1)).toEqual({ penny: 1 });
  });
  it("smallest denomination boundaries", () => {
    expect(changeBreakdown(4)).toEqual({ penny: 4 });
    expect(changeBreakdown(5)).toEqual({ nickel: 1 });
    expect(changeBreakdown(9)).toEqual({ nickel: 1, penny: 4 });
    expect(changeBreakdown(10)).toEqual({ dime: 1 });
  });
  it("exact bill", () => {
    expect(changeBreakdown(2000)).toEqual({ "$20": 1 });
  });
  it.each([1, 99, 100, 1999, 9999, 123456])("breakdown of %i sums back exactly", (cents) => {
    const parts = changeBreakdown(cents);
    const values = { "$20": 2000, "$10": 1000, "$5": 500, "$1": 100,
                     quarter: 25, dime: 10, nickel: 5, penny: 1 };
    const total = Object.entries(parts)
      .reduce((sum, [label, n]) => sum + values[label] * n, 0);
    expect(total).toBe(cents);
  });
});
describe("toCents — the float minefield", () => {
  it.each([
    ["1.10", 110],
    ["2.50", 250],
    ["0", 0],
    ["1234.56", 123456],
  ])("string %s -> %i cents", (input, expected) => {
    expect(toCents(input)).toBe(expected);
  });
  it("0.1 + 0.2 = 30 cents, NOT 30.000000000000004", () => {
    expect(toCents(0.1 + 0.2)).toBe(30);
  });
  it("sub-cent precision is refused", () => {
    expect(() => toCents("0.005")).toThrow(PaymentError);
    expect(() => toCents(1.999)).toThrow(PaymentError);
  });
  it("garbage is refused", () => {
    expect(() => toCents("abc")).toThrow(PaymentError);
    expect(() => toCents("")).toThrow(PaymentError);
    expect(() => toCents(null)).toThrow(PaymentError);
    expect(() => toCents(Infinity)).toThrow(PaymentError);
  });
});
describe("cards", () => {
  it("normal charge", () => {
    const p = payCard(4999);
    expect(p.kind).toBe("card");
    expect(p.amountCents).toBe(4999);
  });
  it("zero and negative rejected", () => {
    expect(() => payCard(0)).toThrow(PaymentError);
    expect(() => payCard(-1)).toThrow(PaymentError);
  });
  it("limit boundary: 1000000 ok, 1000001 declined", () => {
    expect(payCard(1_000_000).amountCents).toBe(1_000_000);
    expect(() => payCard(1_000_001)).toThrow(/declined/);
  });
});
describe("split payments", () => {
  it("partial then card leaves a balance", () => {
    const left = splitPay(5000, [
      { kind: "cash", amountCents: 2000 },
      { kind: "card", amountCents: 2000 },
    ]);
    expect(left).toBe(1000);
  });
  it("fully covered -> 0", () => {
    const left = splitPay(5000, [
      { kind: "cash", amountCents: 2500 },
      { kind: "card", amountCents: 2500 },
    ]);
    expect(left).toBe(0);
  });
  it("overpayment never goes negative", () => {
    expect(splitPay(5000, [{ kind: "card", amountCents: 6000 }])).toBe(0);
  });
  it("zero-cent payment rejected", () => {
    expect(() => splitPay(1000, [{ kind: "cash", amountCents: 0 }]))
      .toThrow(PaymentError);
  });
  it("empty list leaves the full balance", () => {
    expect(splitPay(1234, [])).toBe(1234);
  });
});
describe("empty and huge orders", () => {
  it("empty cart totals are all zero", () => {
    const t = calculateTotals(new Cart(), { today: TODAY });
    expect(t).toEqual({ subtotal: 0, discount: 0, taxable: 0, tax: 0, total: 0 });
  });
  it("tax-exempt-only cart has no tax", () => {
    const cart = new Cart();
    cart.add(MILK, 10);
    const t = calculateTotals(cart, { today: TODAY });
    expect(t.tax).toBe(0);
    expect(t.total).toBe(t.subtotal);
  });
  it("300 coffees stay exact — no float drift anywhere", () => {
    const cart = new Cart();
    cart.add(COFFEE, 300);
    const t = calculateTotals(cart, { today: TODAY });
    expect(t.subtotal).toBe(105000);
    expect(t.tax).toBe(8663);
    expect(t.total).toBe(113663);
  });
});
