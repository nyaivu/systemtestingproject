import { describe, expect, it } from "vitest";
import { formatMoney, paginate, transactionId } from "../../src/receipt.js";
describe("formatMoney", () => {
  it.each([
    [100, "$1.00"],
  ])("formatMoney(%i) === %s", (cents, expected) => {
    expect(formatMoney(cents)).toBe(expected);
  });
  it.todo("formatMoney throws TypeError on floats and non-numbers");
});
describe("paginate", () => {
  it.todo("empty input returns a single empty page");
  it.todo("exact multiple -> no trailing empty page");
  it.todo("partial last page");
  it.each([0, -1, 1.5, "2", NaN])("invalid per_page %s throws", (bad) => {
    expect(() => paginate(["a"], bad)).toThrow(RangeError);
  });
  it.todo("page size larger than input -> one page with everything");
  it.todo("pages concatenate back to the input");
});
describe("transactionId", () => {
  it("deterministic from an explicit Date (worked example)", () => {
    const d = new Date(2026, 11, 25, 9, 30, 5);
    expect(transactionId(d)).toBe("TXN-20261225-093005");
  });
  it.todo("month and day are zero-padded");
});
describe("renderReceipt", () => {
  it.todo("golden output for a fixed order");
  it.todo("discount line omitted when zero, present when positive");
  it.todo("loyalty line omitted when zero points");
});
