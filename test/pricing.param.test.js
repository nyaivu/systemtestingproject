import { describe, expect, it } from "vitest";
import { Cart } from "../src/cart.js";
import { CouponError } from "../src/errors.js";
import {
  applyCoupon,
  bogoDiscount,
  pointsEarned,
  redeem,
  roundDiv,
} from "../src/pricing.js";
import {
  ean13CheckDigit,
  isValidBarcode,
} from "../src/products.js";
import { CHIPS, COFFEE, MILK, NOTEBOOK, SANDWICH } from "./fixtures.js";
describe("rounding", () => {
  it.each([
    [5, 2, 3],
    [4, 2, 2],
    [3, 2, 2],
    [1, 2, 1],
    [7, 8, 1],
    [1005, 100, 10],
    [1050, 100, 11],
    [199, 2, 100],
    [0, 7, 0],
    [-5, 2, -3],
  ])("roundDiv(%i, %i) === %i", (n, d, expected) => {
    expect(roundDiv(n, d)).toBe(expected);
  });
});
describe("barcodes", () => {
  const VALID = ["5901234123457", "4006381333931", "9789251234563"];
  const INVALID = [
    ["empty string", ""],
    ["too short", "590123412345"],
    ["too long", "59012341234567"],
    ["wrong check digit", "5901234123450"],
    ["non-digit", "590123412345x"],
    ["spaces", "59 123412345 7"],
    ["null", null],
    ["number not string", 5901234123457],
    ["undefined", undefined],
  ];
  it.each(VALID)("accepts valid barcode %s", (code) => {
    expect(isValidBarcode(code)).toBe(true);
  });
  it.each(INVALID)("rejects %s", (_label, code) => {
    expect(isValidBarcode(code)).toBe(false);
  });
  it.each([
    ["590123412345", 7],
    ["400638133393", 1],
    ["000000000000", 0],
  ])("check digit of %s is %i", (prefix, expected) => {
    expect(ean13CheckDigit(prefix)).toBe(expected);
  });
});
describe("percent coupons", () => {
  it.each([
    ["WELCOME10", 1, 35],
    ["WELCOME10", 2, 70],
    ["WELCOME10", 7, 245],
    ["HALFOFF", 4, 700],
    ["HALFOFF", 1, 175],
    ["HALFOFF", 3, 525],
  ])("%s on %i coffees discounts %i cents", (code, qty, expected) => {
    const cart = new Cart();
    cart.add(COFFEE, qty);
    expect(applyCoupon(cart, code, "2026-08-15")).toBe(expected);
  });
});
describe("coupon expiry boundary", () => {
  it.each([
    ["2026-08-15", false],
    ["2026-08-31", false],
    ["2026-09-01", true],
    ["2025-01-01", false],
  ])("today=%s throws=%s", (today, throws) => {
    const cart = new Cart();
    cart.add(COFFEE, 20);
    if (throws) {
      expect(() => applyCoupon(cart, "SUMMER", today)).toThrow(CouponError);
    } else {
      expect(applyCoupon(cart, "SUMMER", today)).toBe(300);
    }
  });
});
describe("min-spend coupon", () => {
  it("min-spend boundary: 2374 rejects, exactly 2500 passes", () => {
    const short = new Cart();
    short.add(MILK);
    short.add(CHIPS);
    short.add(SANDWICH, 2);
    expect(short.subtotalCents).toBe(2374);
    expect(() => applyCoupon(short, "SAVE5", "2026-08-15"))
      .toThrow(/requires subtotal/);
    const exact = new Cart();
    exact.add(NOTEBOOK, 5);
    expect(applyCoupon(exact, "SAVE5", "2026-08-15")).toBe(500);
  });
  it("unknown coupon throws", () => {
    const cart = new Cart();
    expect(() => applyCoupon(cart, "FREESTUFF", "2026-08-15"))
      .toThrow(/unknown coupon/);
  });
  it("discount never exceeds subtotal", () => {
    const cart = new Cart();
    cart.add(CHIPS);
    expect(applyCoupon(cart, "HALFOFF", "2026-08-15")).toBeLessThanOrEqual(
      cart.subtotalCents);
  });
});
describe("BOGO 2+1", () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 199],
    [4, 199],
    [5, 199],
    [6, 398],
    [9, 597],
    [10, 597],
  ])("qty %i discounts %i cents", (qty, expected) => {
    expect(bogoDiscount(199, qty)).toBe(expected);
  });
  it.each([-1, -100])("negative qty %i throws", (qty) => {
    expect(() => bogoDiscount(199, qty)).toThrow(RangeError);
  });
  it.each([
    [0, 1],
    [2, -1],
    [-1, 2],
  ])("invalid group buy=%i get=%i throws", (buy, get) => {
    expect(() => bogoDiscount(199, 6, buy, get)).toThrow(RangeError);
  });
});
describe("loyalty", () => {
  it.each([
    [0, 0],
    [100, 10],
    [349, 34],
    [350, 35],
    [123456, 12345],
  ])("total %i cents earns %i points", (totalCents, expected) => {
    expect(pointsEarned(totalCents)).toBe(expected);
  });
  it.each([
    [0, 0],
    [99, 99],
    [100, 100],
    [250, 250],
    [299, 299],
    [1000, 1000],
  ])("redeem %i points -> %i cents", (points, expected) => {
    expect(redeem(points)).toBe(expected);
  });
  it("negative inputs throw", () => {
    expect(() => pointsEarned(-1)).toThrow(RangeError);
    expect(() => redeem(-5)).toThrow(RangeError);
  });
});
