import { describe, expect, it } from "vitest";
import { Cart } from "../../src/cart.js";
import { CouponError } from "../../src/errors.js";
import { calculateTotals, computeTax, roundDiv } from "../../src/pricing.js";
import { CHIPS, COFFEE, MILK, SANDWICH, TODAY } from "../fixtures.js";

describe("stacked coupons", () => {
  it("should add up 2 coupons", () => {
    const cart = new Cart();
    cart.add(COFFEE, 4);
    const expectedDiscount = 840;

    const result = calculateTotals(cart, {
      coupons: ["WELCOME10", "HALFOFF"],
      today: TODAY,
    });
    expect(result.discount).toBe(expectedDiscount);
  });

  it("should not push stacking discount past the subtotal", () => {
    const cart = new Cart();
    cart.add(CHIPS, 1);
    const expectedSubtotal = 199;

    const result = calculateTotals(cart, {
      coupons: ["WELCOME10", "HALFOFF", "SUMMER"],
      today: TODAY,
    });

    expect(result.subtotal).toBe(expectedSubtotal);
    expect(result.discount).toBe(expectedSubtotal);
    expect(result.taxable).toBe(0);
    expect(result.tax).toBe(0);
    expect(result.total).toBe(0);
  });
});

describe("tax proration", () => {
  it("exempt line pays no tax", () => {
    const cart = new Cart();
    cart.add(MILK, 2); // MILK is taxExempt
    const t = calculateTotals(cart, { today: TODAY });
    expect(t.taxable).toBe(0);
    expect(t.tax).toBe(0);
    expect(t.total).toBe(t.subtotal);
  });

  it("worked example: 2 coffees + milk + WELCOME10 = 1064 total", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);
    cart.add(MILK);
    const t = calculateTotals(cart, { coupons: ["WELCOME10"], today: TODAY });
    expect(t.subtotal).toBe(1125);
    expect(t.discount).toBe(113);
    expect(t.taxable).toBe(630);
    expect(t.tax).toBe(52);
    expect(t.total).toBe(1064);
  });

  it("discount is prorated fairly across exempt and taxable lines", () => {
    const cart = new Cart();
    cart.add(COFFEE, 1); // taxable
    cart.add(MILK, 1); // taxExempt
    const t = calculateTotals(cart, { coupons: ["HALFOFF"], today: TODAY });

    const coffeeLine = cart.lines.find((l) => !l.product.taxExempt);
    const expectedCoffeeDiscount = roundDiv(
      t.discount * coffeeLine.lineTotalCents,
      t.subtotal,
    );
    expect(t.taxable).toBe(coffeeLine.lineTotalCents - expectedCoffeeDiscount);
    expect(t.tax).toBe(roundDiv(t.taxable * 825, 10000));
  });
});

describe("loyalty redemption", () => {
  it("points reduce the total", () => {
    const cart = new Cart();
    cart.add(SANDWICH, 1);
    const withoutPoints = calculateTotals(cart, { taxBps: 0, today: TODAY });
    const withPoints = calculateTotals(cart, {
      loyaltyPoints: 200, // 200 pts = 200 cents ($2.00)
      taxBps: 0,
      today: TODAY,
    });

    expect(withPoints.discount).toBe(200);
    expect(withPoints.total).toBe(withoutPoints.total - 200);
  });

  it("points cannot exceed the cart", () => {
    const cart = new Cart();
    cart.add(CHIPS, 1); // 199 cents
    const t = calculateTotals(cart, { loyaltyPoints: 5000, today: TODAY });

    expect(t.discount).toBe(t.subtotal);
    expect(t.taxable).toBe(0);
    expect(t.tax).toBe(0);
    expect(t.total).toBe(0);
  });
});

describe("custom tax rates", () => {
  it.each([
    [0, 0],
    [500, 88],
    [825, 144],
  ])("tax at %i bps on $17.50 is %i cents", (rateBps, expected) => {
    const cart = new Cart();
    cart.add(SANDWICH, 2);
    expect(calculateTotals(cart, { taxBps: rateBps, today: TODAY }).tax).toBe(
      expected,
    );
  });
});

describe("roundDiv edge cases", () => {
  it("dividing by zero throws", () => {
    expect(() => roundDiv(10, 0)).toThrow(TypeError);
    expect(() => roundDiv(0, 0)).toThrow(TypeError);
  });

  it("0 numerator stays 0 for any denominator", () => {
    expect(roundDiv(0, 1)).toBe(0);
    expect(roundDiv(0, 999)).toBe(0);
    expect(roundDiv(0, -7)).toBe(0);
  });

  it("matches Math.floor((2a+b)/(2b)) alternative for positive inputs", () => {
    for (let a = 0; a <= 25; a++) {
      for (let b = 1; b <= 25; b++) {
        expect(roundDiv(a, b)).toBe(Math.floor((2 * a + b) / (2 * b)));
      }
    }
  });

  it("rejects non-integer inputs and handles negative denominators", () => {
    expect(() => roundDiv(1.5, 2)).toThrow(TypeError);
    expect(() => roundDiv(10, 2.5)).toThrow(TypeError);
    expect(() => roundDiv("10", 2)).toThrow(TypeError);
    expect(roundDiv(5, -2)).toBe(-3);
    expect(roundDiv(-5, -2)).toBe(3);
  });
});

describe("extra pricing coverage (computeTax, EXPIRED1, defaults)", () => {
  it("computeTax ignores tax-exempt lines and uses DEFAULT_TAX_BPS by default", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);
    cart.add(MILK, 3);
    const coffeeSubtotal = cart.lines[0].lineTotalCents;

    expect(computeTax(cart)).toBe(roundDiv(coffeeSubtotal * 825, 10000));
    expect(computeTax(cart, 1000)).toBe(roundDiv(coffeeSubtotal * 1000, 10000));
  });

  it("EXPIRED1 coupon throws CouponError when today is past 2025-01-01", () => {
    const cart = new Cart();
    cart.add(COFFEE, 1);
    expect(() =>
      calculateTotals(cart, { coupons: ["EXPIRED1"], today: "2025-01-02" }),
    ).toThrow(CouponError);
  });

  it("calculateTotals works with default options object omitted", () => {
    const cart = new Cart();
    cart.add(CHIPS, 1);
    const t = calculateTotals(cart);
    expect(t.subtotal).toBe(199);
    expect(t.discount).toBe(0);
    expect(t.total).toBe(199 + t.tax);
  });
});
