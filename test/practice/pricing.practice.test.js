import { describe, expect, it } from "vitest";
import { Cart } from "../../src/cart.js";
import { calculateTotals, roundDiv } from "../../src/pricing.js";
import { CHIPS, COFFEE, MILK, SANDWICH, TODAY } from "../fixtures.js";
describe("stacked coupons", () => {
<<<<<<< HEAD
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

=======
  it.todo("two percent coupons add up");
>>>>>>> a6c14af47d3e61bcf74ba731738dc1fef2da56c8
  it.todo("stacking cannot push discount past the subtotal");
});
describe("tax proration", () => {
  it.todo("exempt line pays no tax");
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
  it.todo("discount is prorated fairly across exempt and taxable lines");
});
describe("loyalty redemption", () => {
  it.todo("points reduce the total");
  it.todo("points cannot exceed the cart");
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
  it.todo("dividing by zero throws");
  it.todo("0 numerator stays 0 for any denominator");
  it.todo("matches Math.floor((2a+b)/(2b)) alternative for positive inputs");
});
