import { describe, expect, it } from "vitest";
import { InvalidBarcodeError, UnknownProductError } from "../../src/errors.js";
import {
  CATALOG,
  Product,
  ean13CheckDigit,
  getProduct,
  isValidBarcode,
  parseBarcode,
} from "../../src/products.js";
import { COFFEE } from "../fixtures.js";

describe("catalog invariants", () => {
  it("every catalog barcode is valid", () => {
    for (const sku of CATALOG.keys()) {
      expect(isValidBarcode(sku), `${sku} failed its own checksum`).toBe(true);
    }
  });

  it("corrupt one digit of each barcode and expect rejection", () => {
    for (const sku of CATALOG.keys()) {
      for (let i = 0; i < sku.length; i++) {
        const flipped = String((Number(sku[i]) + 1) % 10);
        const corrupted = sku.slice(0, i) + flipped + sku.slice(i + 1);
        expect(
          isValidBarcode(corrupted),
          `corrupted index ${i} (${corrupted}) should be invalid`,
        ).toBe(false);
      }
    }
  });

  const findCoffeeSku = () => {
    for (const [sku, product] of CATALOG.entries()) {
      if (product.name === COFFEE.name) {
        return sku;
      }
    }
    return [...CATALOG.keys()][0];
  };

  it("getProduct returns the right fields for the coffee SKU", () => {
    const coffeeSku = findCoffeeSku();
    const product = getProduct(coffeeSku);

    expect(product.sku).toBe(coffeeSku);
    expect(product.name).toBe("House Coffee 12oz");
    expect(Number.isInteger(product.priceCents)).toBe(true);
    expect(product.priceCents).toBeGreaterThan(0);
  });

  it("parseBarcode echoes valid scans and throws InvalidBarcodeError", () => {
    const validSku = findCoffeeSku();

    expect(parseBarcode(validSku)).toBe(validSku);
    expect(() => parseBarcode(`  ${validSku}  `)).toThrow(InvalidBarcodeError);
    expect(() => parseBarcode("12345")).toThrow(InvalidBarcodeError);
    expect(() => parseBarcode("not-a-barcode")).toThrow(InvalidBarcodeError);
  });
  it("getProduct throws UnknownProductError for a missing SKU", () => {
    // Valid EAN-13 checksum that does not exist in CATALOG
    const prefix = "999999999999";
    const missingSku = prefix + ean13CheckDigit(prefix);
    expect(isValidBarcode(missingSku)).toBe(true);
    expect(() => getProduct(missingSku)).toThrow(UnknownProductError);
  });

  it.each([...CATALOG.keys()])("price of %s is a positive integer", (sku) => {
    expect(Number.isInteger(getProduct(sku).priceCents)).toBe(true);
    expect(getProduct(sku).priceCents).toBeGreaterThan(0);
  });
});

describe("barcode edge cases", () => {
  it("a non-string never validates (numbers, null, arrays, NaN)", () => {
    for (const bad of [4006381333931, null, undefined, [], {}, NaN, true]) {
      expect(isValidBarcode(bad)).toBe(false);
    }
  });

  it("ean13CheckDigit rejects malformed prefixes", () => {
    expect(() => ean13CheckDigit("12345")).toThrow();
    expect(() => ean13CheckDigit("1234567890123")).toThrow();
    expect(() => ean13CheckDigit("12345678901a")).toThrow();
    expect(() => ean13CheckDigit(123456789012)).toThrow();
  });
});

describe("Product immutability and constructor defaults", () => {
  it("freezes Product instances and applies default optional fields", () => {
    const p = new Product({
      sku: "4006381333931",
      name: "Test Item",
      priceCents: 250,
    });

    expect(Object.isFrozen(p)).toBe(true);
    expect(p.category).toBe("general");
    expect(p.taxExempt).toBe(false);
    expect(p.ageRestricted).toBe(false);
    expect(p.maxPerTxn).toBe(null);
    expect(() => {
      p.priceCents = 100;
    }).toThrow(TypeError);
  });
});
