// PRACTICE — pricing integration: combine cart + coupons + tax + loyalty.
// The hardest scenarios live where features INTERACT. These stubs ask you
// to pin down exactly that. Run: npm test -- test/practice/pricing

import { describe, expect, it } from "vitest";

import { Cart } from "../../src/cart.js";
import { calculateTotals, roundDiv } from "../../src/pricing.js";
import { CHIPS, COFFEE, MILK, SANDWICH, TODAY } from "../fixtures.js";

describe("stacked coupons", () => {
  //   Use calculateTotals(cart, { coupons: ["WELCOME10", "HALFOFF"], today: TODAY })
  //   and assert .discount === 840.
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

  it.todo("stacking cannot push discount past the subtotal");
  // TODO: cheapest cart (1 chips = 199) + everything generous.
  //   Assert discount <= subtotal and total >= 0.
});

describe("tax proration", () => {
  it.todo("exempt line pays no tax");
  // TODO: 1 coffee + 1 milk, no coupons.
  //   Taxable = 350 only. tax = roundDiv(350*825, 10000) = 29 (28.875 -> 29).

  it("worked example: 2 coffees + milk + WELCOME10 = 1064 total", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);
    cart.add(MILK);
    const t = calculateTotals(cart, { coupons: ["WELCOME10"], today: TODAY });
    expect(t.subtotal).toBe(1125);
    expect(t.discount).toBe(113); // 112.5 -> half-up
    expect(t.taxable).toBe(630); // 700 - roundDiv(113*700/1125) = 700 - 70
    expect(t.tax).toBe(52); // 630*825/10000 = 51.975 -> 52
    expect(t.total).toBe(1064);
  });

  it.todo("discount is prorated fairly across exempt and taxable lines");
  // TODO: 10 coffees (3500) + 5 milks (2125) + WELCOME10.
  //   Hand-compute first: discount 563 (562.5 -> up), taxable = 3500 - 350 = 3150,
  //   tax = roundDiv(3150*825, 10000) = 260 (259.875), total = 5625 - 563 + 260.
  //   If the code disagrees with your math — decide who is wrong!
});

describe("loyalty redemption", () => {
  it.todo("points reduce the total");
  // TODO: 4 coffees = 1400, redeem 350 points (= 350 cents).
  //   discount 350, total = 1400 - 350 + tax(1050 * 8.25% = 86.625 -> 87) = 1137.

  it.todo("points cannot exceed the cart");
  // TODO: 1 chips (199), redeem 100000 points.
  //   discount capped at 199; total must not go negative.
});

describe("custom tax rates", () => {
  // 2 sandwiches = 1750 taxable cents.
  it.each([
    // [rateBps, expectedTaxCents]  — verify each with roundDiv by hand first!
    [0, 0],
    [500, 88], // 1750*0.05 = 87.5 -> half-up 88
    [825, 144], // 144.375 -> 144
    // TODO: add 999 (174.825 -> 175) and one more row of your choice.
  ])("tax at %i bps on $17.50 is %i cents", (rateBps, expected) => {
    const cart = new Cart();
    cart.add(SANDWICH, 2);
    expect(calculateTotals(cart, { taxBps: rateBps, today: TODAY }).tax).toBe(
      expected,
    );
  });
});

describe("roundDiv edge cases", () => {
  it.todo("dividing by zero throws");
  it.todo("0 numerator stays 0 for any denominator");
  it.todo("matches Math.floor((2a+b)/(2b)) alternative for positive inputs");
  // TODO: generate 50 random positive pairs; the two formulas must agree.
  //   (Watch out: Math.random() in tests = flaky. Seed it or use fixed pairs.)
});
