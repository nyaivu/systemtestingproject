import { describe, expect, it } from "vitest";
import { Cart } from "../src/cart.js";
import {
  AgeRestrictedError,
  InvalidQuantityError,
  UnknownProductError,
} from "../src/errors.js";
import { CHIPS, CIDER, COFFEE, SANDWICH, SHOT } from "./fixtures.js";
describe("Cart basics", () => {
  it("new cart is empty", () => {
    const cart = new Cart();
    expect(cart.isEmpty).toBe(true);
    expect(cart.itemCount).toBe(0);
    expect(cart.subtotalCents).toBe(0);
  });
  it("add one item", () => {
    const cart = new Cart();
    cart.add(COFFEE);
    expect(cart.itemCount).toBe(1);
    expect(cart.subtotalCents).toBe(350);
  });
  it("add multiple qty", () => {
    const cart = new Cart();
    cart.add(COFFEE, 3);
    expect(cart.itemCount).toBe(3);
    expect(cart.subtotalCents).toBe(1050);
  });
  it("duplicate scan merges into one line", () => {
    const cart = new Cart();
    cart.add(CHIPS);
    cart.add(CHIPS);
    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0].qty).toBe(2);
  });
  it("remove item", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);
    cart.add(CHIPS, 3);
    cart.remove(CHIPS);
    expect(cart.lines.every((l) => l.product.sku !== CHIPS)).toBe(true);
    expect(cart.itemCount).toBe(2);
  });
  it("clear empties the cart", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);
    cart.add(SANDWICH);
    cart.clear();
    expect(cart.isEmpty).toBe(true);
  });
  it("subtotal is exact integer cents, never float mush", () => {
    const cart = new Cart();
    cart.add(SANDWICH, 7);
    expect(Number.isInteger(cart.subtotalCents)).toBe(true);
    expect(cart.subtotalCents).toBe(6125);
  });
});
describe("Cart validation", () => {
  it("rejects zero qty", () => {
    const cart = new Cart();
    expect(() => cart.add(COFFEE, 0)).toThrow(InvalidQuantityError);
  });
  it("rejects negative qty", () => {
    const cart = new Cart();
    expect(() => cart.add(COFFEE, -2)).toThrow(InvalidQuantityError);
  });
  it("rejects float qty", () => {
    const cart = new Cart();
    expect(() => cart.add(COFFEE, 1.5)).toThrow(InvalidQuantityError);
  });
  it("rejects string qty — JS coercion trap", () => {
    const cart = new Cart();
    expect(() => cart.add(COFFEE, "2")).toThrow(InvalidQuantityError);
  });
  it("rejects boolean qty", () => {
    const cart = new Cart();
    expect(() => cart.add(COFFEE, true)).toThrow(InvalidQuantityError);
  });
  it("rejects NaN and Infinity", () => {
    const cart = new Cart();
    expect(() => cart.add(COFFEE, NaN)).toThrow(InvalidQuantityError);
    expect(() => cart.add(COFFEE, Infinity)).toThrow(InvalidQuantityError);
  });
  it("rejects unknown sku", () => {
    const cart = new Cart();
    expect(() => cart.add("0000000000000")).toThrow(UnknownProductError);
  });
  it("age-restricted item needs ID check first", () => {
    const cart = new Cart();
    expect(() => cart.add(CIDER)).toThrow(AgeRestrictedError);
    cart.verifyAge(CIDER);
    cart.add(CIDER);
    expect(cart.itemCount).toBe(1);
  });
  it("per-transaction cap: 4th shot ok, 5th refused", () => {
    const cart = new Cart();
    cart.add(SHOT, 4);
    expect(cart.subtotalCents).toBe(1196);
    expect(() => cart.add(SHOT)).toThrow(InvalidQuantityError);
  });
});
