import { describe, expect, it } from "vitest";

import { Cart } from "../src/cart.js";
import { CHIPS, COFFEE, TODAY } from "./fixtures.js";
import { payCash, changeBreakdown } from "../src/payment.js";
import { calculateTotals, pointsEarned } from "../src/pricing.js";
import {
  formatMoney,
  paginate,
  renderReceipt,
  transactionId,
} from "../src/receipt.js";

const storeLine = "=".repeat(12) + "NODE-MART KIOSK" + "=".repeat(13);
const thanksLine = "=".repeat(15) + "Thank you!" + "=".repeat(15);
const dashes = "-".repeat(40);
const row = (label, amount) => label.padEnd(28) + amount.padStart(12);

describe("formatMoney", () => {
  it.each([
    [0, "$0.00"],
    [5, "$0.05"],
    [100, "$1.00"],
    [105, "$1.05"],
    [123456, "$1,234.56"],
    [99999999, "$999,999.99"],
    [1000000000, "$10,000,000.00"],
  ])("formatMoney(%i) === %s", (cents, expected) => {
    expect(formatMoney(cents)).toBe(expected);
  });

  it.each([
    [-1, "-$0.01"],
    [-101, "-$1.01"],
    [-100000, "-$1,000.00"],
  ])("negative %i renders %s", (cents, expected) => {
    expect(formatMoney(cents)).toBe(expected);
  });

  it.each([1.5, "100", NaN, null, undefined])("rejects non-integer %s", (bad) => {
    expect(() => formatMoney(bad)).toThrow(TypeError);
  });
});

describe("transactionId", () => {
  it("formats local time fields deterministically", () => {
    expect(transactionId(new Date(2026, 11, 25, 9, 30, 5))).toBe("TXN-20261225-093005");
  });

  it("zero-pads single-digit month, day, and time", () => {
    expect(transactionId(new Date(2026, 0, 1, 0, 0, 0))).toBe("TXN-20260101-000000");
  });
});

describe("paginate", () => {
  it("empty input returns a single empty page", () => {
    expect(paginate([], 3)).toEqual([[]]);
  });

  it("exact multiple leaves no trailing empty page", () => {
    expect(paginate([1, 2, 3, 4, 5, 6], 3)).toEqual([[1, 2, 3], [4, 5, 6]]);
  });

  it("remainder lands on a partial last page", () => {
    expect(paginate([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
  });

  it("page size larger than input yields one full page", () => {
    expect(paginate(["a", "b"], 100)).toEqual([["a", "b"]]);
  });

  it("pages concatenate back to the input", () => {
    const lines = Array.from({ length: 11 }, (_, i) => `line ${i}`);
    for (const size of [1, 2, 3, 5, 11, 50]) {
      expect(paginate(lines, size).flat()).toEqual(lines);
    }
  });
});

describe("renderReceipt", () => {
  const base = {
    store: "NODE-MART KIOSK",
    txn: "TXN-20261225-093000",
    when: new Date(2026, 11, 25, 9, 30, 0),
    items: [
      { name: "House Coffee 12oz", qty: 2, lineTotalCents: 700 },
      { name: "Sea Salt Chips", qty: 3, lineTotalCents: 597 },
    ],
    subtotalCents: 1297,
    discountCents: 130,
    taxCents: 96,
    totalCents: 1263,
    tenderedCents: 2000,
    changeCents: 737,
    earnedPoints: 126,
  };

  it("renders the exact golden output", () => {
    expect(renderReceipt(base)).toEqual([
      storeLine,
      "TXN-20261225-093000",
      "2026-12-25 09:30",
      dashes,
      row("1. House Coffee 12oz x2", "$7.00"),
      row("2. Sea Salt Chips x3", "$5.97"),
      dashes,
      row("SUBTOTAL", "$12.97"),
      row("DISCOUNT", "-$1.30"),
      row("TAX", "$0.96"),
      row("TOTAL", "$12.63"),
      row("TENDERED", "$20.00"),
      row("CHANGE", "$7.37"),
      "+126 loyalty points",
      thanksLine,
    ]);
  });

  it("keeps banner, separators, and amount rows at exactly 40 columns", () => {
    const lines = renderReceipt(base);
    for (const i of [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14]) {
      expect(lines[i]).toHaveLength(40);
    }
  });

  it("omits the DISCOUNT line when discount is zero", () => {
    const lines = renderReceipt({ ...base, discountCents: 0, earnedPoints: 0 });
    expect(lines.some((l) => l.startsWith("DISCOUNT"))).toBe(false);
    expect(lines.some((l) => l.includes("loyalty points"))).toBe(false);
    expect(lines).toHaveLength(13);
  });

  it("keeps a one-cent discount visible", () => {
    const text = renderReceipt({ ...base, discountCents: 1 }).join("\n");
    expect(text).toContain("-$0.01");
  });
});

describe("checkout end to end", () => {
  it("cart to totals to payment to receipt without hand-fed numbers", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);
    cart.add(CHIPS, 3);

    const t = calculateTotals(cart, { coupons: ["WELCOME10"], today: TODAY });
    expect(t).toMatchObject({
      subtotal: 1297,
      discount: 130,
      taxable: 1167,
      tax: 96,
      total: 1263,
    });

    const change = payCash(t.total, 2000);
    expect(change).toBe(737);
    expect(changeBreakdown(change)).toEqual({
      "$5": 1, "$1": 2, quarter: 1, dime: 1, penny: 2,
    });

    const points = pointsEarned(t.total);
    expect(points).toBe(126);

    const lines = renderReceipt({
      store: "NODE-MART KIOSK",
      txn: "TXN-20261225-093000",
      when: new Date(2026, 11, 25, 9, 30, 0),
      items: cart.lines.map((l) => ({
        name: l.product.name, qty: l.qty, lineTotalCents: l.lineTotalCents,
      })),
      subtotalCents: t.subtotal,
      discountCents: t.discount,
      taxCents: t.tax,
      totalCents: t.total,
      tenderedCents: 2000,
      changeCents: change,
      earnedPoints: points,
    });

    expect(lines).toEqual([
      storeLine,
      "TXN-20261225-093000",
      "2026-12-25 09:30",
      dashes,
      row("1. House Coffee 12oz x2", "$7.00"),
      row("2. Sea Salt Chips x3", "$5.97"),
      dashes,
      row("SUBTOTAL", "$12.97"),
      row("DISCOUNT", "-$1.30"),
      row("TAX", "$0.96"),
      row("TOTAL", "$12.63"),
      row("TENDERED", "$20.00"),
      row("CHANGE", "$7.37"),
      "+126 loyalty points",
      thanksLine,
    ]);
  });
});
