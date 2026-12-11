import { describe, expect, it } from "vitest";
import { InvalidBarcodeError, UnknownProductError } from "../../src/errors.js";
import { CATALOG, getProduct, isValidBarcode, parseBarcode } from "../../src/products.js";
describe("catalog invariants", () => {
  it("every catalog barcode is valid", () => {
    for (const sku of CATALOG.keys()) {
      expect(isValidBarcode(sku), `${sku} failed its own checksum`).toBe(true);
    }
  });
  it.todo("corrupt one digit of each barcode and expect rejection");
  it.todo("getProduct returns the right fields for the coffee SKU");
  it.todo("getProduct throws UnknownProductError for a missing SKU");
  it.each([...CATALOG.keys()])("price of %s is a positive integer", (sku) => {
    expect(Number.isInteger(getProduct(sku).priceCents)).toBe(true);
    expect(getProduct(sku).priceCents).toBeGreaterThan(0);
  });
  it.todo("parseBarcode echoes valid scans and throws InvalidBarcodeError");
});
describe("barcode edge cases", () => {
  it.todo("a non-string never validates (numbers, null, arrays, NaN)");
  it.todo("ean13CheckDigit rejects malformed prefixes");
});
