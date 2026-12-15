import { describe, expect, it } from "vitest";
import { Cart } from "../../src/cart.js";
import { calculateTotals } from "../../src/pricing.js";
import {
  formatMoney,
  paginate,
  renderReceipt,
  transactionId,
} from "../../src/receipt.js";
import { COFFEE, MILK, TODAY } from "../fixtures.js";
import { CATALOG } from "../../src/products.js";

describe("formatMoney", () => {
  it.each([
    [0, "$0.00"],
    [5, "$0.05"],
    [100, "$1.00"],
    [-250, "-$2.50"],
  ])("formatMoney(%i) === %s", (cents, expected) => {
    expect(formatMoney(cents)).toBe(expected);
  });

  it("formatMoney throws TypeError on floats and non-numbers", () => {
    for (const bad of [1.5, 0.1, "100", null, undefined, NaN, Infinity]) {
      expect(() => formatMoney(bad)).toThrow(TypeError);
    }
  });
});

describe("paginate", () => {
  it("empty input returns a single empty page", () => {
    expect(paginate([], 3)).toEqual([[]]);
  });

  it("exact multiple -> no trailing empty page", () => {
    expect(paginate([1, 2, 3, 4], 2)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("partial last page", () => {
    expect(paginate([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it.each([0, -1, 1.5, "2", NaN])("invalid per_page %s throws", (bad) => {
    expect(() => paginate(["a"], bad)).toThrow(RangeError);
  });

  it("page size larger than input -> one page with everything", () => {
    expect(paginate(["a", "b"], 10)).toEqual([["a", "b"]]);
  });

  it("pages concatenate back to the input", () => {
    const items = Array.from({ length: 17 }, (_, i) => `item-${i}`);
    const pages = paginate(items, 4);
    expect(pages.flat()).toEqual(items);
  });
});

describe("transactionId", () => {
  it("deterministic from an explicit Date (worked example)", () => {
    const d = new Date(2026, 11, 25, 9, 30, 5);
    expect(transactionId(d)).toBe("TXN-20261225-093005");
  });

  it("month and day are zero-padded", () => {
    const d = new Date(2026, 0, 5, 1, 2, 3); // Jan 5, 01:02:03
    expect(transactionId(d)).toBe("TXN-20260105-010203");
  });
});
describe("renderReceipt", () => {
  const when = new Date(2026, 0, 5, 1, 2, 3);
  const txn = transactionId(when);

  it("golden output for a fixed order", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);
    cart.add(MILK, 1);
    const totals = calculateTotals(cart, {
      coupons: ["WELCOME10"],
      today: TODAY,
    });

    const lines = renderReceipt({
      store: "Corner Mart",
      txn,
      when,
      items: cart.lines.map((l) => ({
        name: l.product.name,
        qty: l.qty,
        lineTotalCents: l.lineTotalCents,
      })),
      subtotalCents: totals.subtotal,
      discountCents: totals.discount,
      taxCents: totals.tax,
      totalCents: totals.total,
      tenderedCents: 1100,
      changeCents: 1100 - totals.total,
      earnedPoints: 106,
    });

    const text = lines.join("\n");
    expect(lines[0]).toContain("Corner Mart");
    expect(text).toContain(txn);
    expect(text).toContain("2026-01-05 01:02");
    expect(text).toContain("1. ");
    expect(text).toContain("2. ");
    expect(text).toContain("-$1.13");
    expect(text).toContain("$10.64");
    expect(text).toContain("+106 loyalty points");
    expect(lines.at(-1)).toContain("Thank you!");
  });

  it("discount line omitted when zero, present when positive", () => {
    const cart = new Cart();
    cart.add(COFFEE, 1);

    const noDiscount = calculateTotals(cart, { today: TODAY });
    const withDiscount = calculateTotals(cart, {
      coupons: ["WELCOME10"],
      today: TODAY,
    });

    const baseItems = cart.lines.map((l) => ({
      name: l.product.name,
      qty: l.qty,
      lineTotalCents: l.lineTotalCents,
    }));

    const plainText = renderReceipt({
      store: "Corner Mart",
      txn,
      when,
      items: baseItems,
      subtotalCents: noDiscount.subtotal,
      discountCents: noDiscount.discount,
      taxCents: noDiscount.tax,
      totalCents: noDiscount.total,
      tenderedCents: noDiscount.total,
      changeCents: 0,
    }).join("\n");

    const discountedText = renderReceipt({
      store: "Corner Mart",
      txn,
      when,
      items: baseItems,
      subtotalCents: withDiscount.subtotal,
      discountCents: withDiscount.discount,
      taxCents: withDiscount.tax,
      totalCents: withDiscount.total,
      tenderedCents: withDiscount.total,
      changeCents: 0,
    }).join("\n");

    expect(plainText).not.toMatch(/DISCOUNT/i);
    expect(discountedText).toMatch(/DISCOUNT/i);
  });

  it("loyalty line omitted when zero points or omitted earnedPoints", () => {
    const cart = new Cart();
    cart.add(COFFEE, 1);
    const totals = calculateTotals(cart, { today: TODAY });
    const baseItems = cart.lines.map((l) => ({
      name: l.product.name,
      qty: l.qty,
      lineTotalCents: l.lineTotalCents,
    }));

    const zeroPointsText = renderReceipt({
      store: "Corner Mart",
      txn,
      when,
      items: baseItems,
      subtotalCents: totals.subtotal,
      discountCents: totals.discount,
      taxCents: totals.tax,
      totalCents: totals.total,
      tenderedCents: totals.total,
      changeCents: 0,
      earnedPoints: 0,
    }).join("\n");

    const omittedPointsText = renderReceipt({
      store: "Corner Mart",
      txn,
      when,
      items: baseItems,
      subtotalCents: totals.subtotal,
      discountCents: totals.discount,
      taxCents: totals.tax,
      totalCents: totals.total,
      tenderedCents: totals.total,
      changeCents: 0,
    }).join("\n");

    expect(zeroPointsText).not.toMatch(/loyalty points/i);
    expect(omittedPointsText).not.toMatch(/loyalty points/i);
  });

  it("handles very long store names (>= 40 chars) and item names (>= 28 chars) without throwing", () => {
    const longItemName = "Artisanal Single-Origin Cold Brew Reserve";
    const longStore = "The Extraordinarily Long Neighborhood General Store";

    const lines = renderReceipt({
      store: longStore,
      txn,
      when,
      items: [
        {
          name: longItemName,
          qty: 1,
          lineTotalCents: 550,
        },
      ],
      subtotalCents: 550,
      discountCents: 0,
      taxCents: 45,
      totalCents: 595,
      tenderedCents: 600,
      changeCents: 5,
    });

    const text = lines.join("\n");
    expect(Array.isArray(lines)).toBe(true);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines[0]).toContain(longStore);
    expect(text).toContain(txn);
    expect(text).toContain("2026-01-05 01:02");
    expect(text).toContain("1. ");
    expect(text).toContain(longItemName.slice(0, 20));
    expect(text).toContain("$5.50");
    expect(text).toContain("$5.95");
    expect(lines.at(-1)).toContain("Thank you!");
  });
});
