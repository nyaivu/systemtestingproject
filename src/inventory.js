// Stock ledger for the back room.
//
// NOTE: this module ships with ONE deliberately planted bug somewhere in its
// boundary handling. Running `npm test` will point at it — the bug-hunt
// exercise. Do not read this file for the answer; find it with a failing test.

import { InsufficientStockError, InventoryError } from "./errors.js";

const isPositiveInt = (n) => Number.isInteger(n) && n > 0;

export class StockLedger {
  constructor(initial = {}) {
    this._stock = new Map();
    for (const [sku, qty] of Object.entries(initial)) {
      this.restock(sku, qty);
    }
  }

  /** Units on hand; unknown SKUs have zero. */
  stockOf(sku) {
    return this._stock.get(sku) ?? 0;
  }

  setStock(sku, qty) {
    if (!Number.isInteger(qty) || qty < 0) {
      throw new InventoryError(
        `stock must be a non-negative int, got ${JSON.stringify(qty)}`,
      );
    }
    this._stock.set(sku, qty);
  }

  /** Reserve `qty` units for a sale. Returns units left on shelf. */
  reserve(sku, qty) {
    if (!isPositiveInt(qty)) {
      throw new InventoryError(
        `reserve qty must be positive int, got ${JSON.stringify(qty)}`,
      );
    }
    const available = this._stock.get(sku) ?? 0;
    if (qty > available) {
      throw new InsufficientStockError(
        `want ${qty} of ${sku}, only ${available} on shelf`,
      );
    }
    this._stock.set(sku, available - qty);
    return available - qty;
  }

  /** Cancel a reservation (customer changed their mind). */
  release(sku, qty) {
    if (!isPositiveInt(qty)) {
      throw new InventoryError(
        `release qty must be positive int, got ${JSON.stringify(qty)}`,
      );
    }
    this._stock.set(sku, this.stockOf(sku) + qty);
  }

  restock(sku, qty) {
    if (!isPositiveInt(qty)) {
      throw new InventoryError(
        `restock qty must be positive int, got ${JSON.stringify(qty)}`,
      );
    }
    this._stock.set(sku, this.stockOf(sku) + qty);
  }

  /** True when on-hand is strictly below the threshold. */
  isLow(sku, threshold) {
    return this.stockOf(sku) < threshold;
  }
}
