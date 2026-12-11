import { describe, expect, it } from "vitest";
import { InsufficientStockError, InventoryError } from "../src/errors.js";
import { StockLedger } from "../src/inventory.js";
import { COFFEE, MILK, SANDWICH, makeLedger } from "./fixtures.js";
describe("reserve boundaries", () => {
  it.each([
    [5, 1, true],
    [5, 4, true],
    [5, 5, true],
    [5, 6, false],
    [1, 1, true],
    [0, 1, false],
  ])("stock %i, reserve %i, succeeds=%s", (stock, qty, shouldSucceed) => {
    const ledger = makeLedger();
    ledger.setStock(COFFEE, stock);
    if (shouldSucceed) {
      expect(ledger.reserve(COFFEE, qty)).toBe(stock - qty);
      expect(ledger.stockOf(COFFEE)).toBe(stock - qty);
    } else {
      expect(() => ledger.reserve(COFFEE, qty)).toThrow(InsufficientStockError);
      expect(ledger.stockOf(COFFEE)).toBe(stock);
    }
  });
  it("qty validation rejects junk", () => {
    const ledger = makeLedger();
    for (const bad of [0, -1, true, 1.5, "2", NaN]) {
      expect(() => ledger.reserve(SANDWICH, bad)).toThrow(InventoryError);
    }
  });
  it("unknown sku has zero stock", () => {
    const ledger = makeLedger();
    expect(() => ledger.reserve("9999999999999", 1)).toThrow(InsufficientStockError);
  });
});
describe("release and restock", () => {
  it("release returns units", () => {
    const ledger = makeLedger();
    const before = ledger.stockOf(MILK);
    ledger.reserve(MILK, 2);
    ledger.release(MILK, 2);
    expect(ledger.stockOf(MILK)).toBe(before);
  });
  it("restock accumulates", () => {
    const ledger = makeLedger();
    const before = ledger.stockOf(COFFEE);
    ledger.restock(COFFEE, 10);
    ledger.restock(COFFEE, 5);
    expect(ledger.stockOf(COFFEE)).toBe(before + 15);
  });
  it("restock rejects non-positive", () => {
    const ledger = makeLedger();
    expect(() => ledger.restock(COFFEE, 0)).toThrow(InventoryError);
    expect(() => ledger.restock(COFFEE, -3)).toThrow(InventoryError);
  });
});
describe("low stock", () => {
  it.each([
    [10, 5, false],
    [5, 5, false],
    [4, 5, true],
    [0, 0, false],
    [0, 1, true],
  ])("stock %i threshold %i -> low=%s", (stock, threshold, low) => {
    const ledger = makeLedger();
    ledger.setStock(SANDWICH, stock);
    expect(ledger.isLow(SANDWICH, threshold)).toBe(low);
  });
});
