import { AgeRestrictedError, InvalidQuantityError } from "./errors.js";
import { getProduct } from "./products.js";
function validateQty(qty) {
  if (!Number.isInteger(qty)) {
    throw new InvalidQuantityError(`quantity must be an int, got ${JSON.stringify(qty)}`);
  }
  if (qty <= 0) {
    throw new InvalidQuantityError(`quantity must be positive, got ${qty}`);
  }
  return qty;
}
export class CartLine {
  constructor(product, qty) {
    this.product = product;
    this.qty = qty;
    Object.freeze(this);
  }
  get lineTotalCents() {
    return this.product.priceCents * this.qty;
  }
}
export class Cart {
  constructor() {
    this._lines = new Map();
    this._ageVerified = new Set();
  }
  add(sku, qty = 1) {
    validateQty(qty);
    const product = getProduct(sku);
    if (product.ageRestricted && !this._ageVerified.has(sku)) {
      throw new AgeRestrictedError(`${product.name} requires ID check`);
    }
    if (product.maxPerTxn !== null) {
      const current = this._lines.has(sku) ? this._lines.get(sku).qty : 0;
      if (current + qty > product.maxPerTxn) {
        throw new InvalidQuantityError(
          `limit ${product.maxPerTxn} per txn for ${product.name}`);
      }
    }
    const newQty = qty + (this._lines.has(sku) ? this._lines.get(sku).qty : 0);
    const line = new CartLine(product, newQty);
    this._lines.set(sku, line);
    return line;
  }
  verifyAge(sku) {
    getProduct(sku);
    this._ageVerified.add(sku);
  }
  remove(sku) {
    this._lines.delete(sku);
  }
  clear() {
    this._lines.clear();
  }
  get lines() {
    return Array.from(this._lines.values());
  }
  get itemCount() {
    let n = 0;
    for (const line of this._lines.values()) n += line.qty;
    return n;
  }
  get isEmpty() {
    return this._lines.size === 0;
  }
  get subtotalCents() {
    let total = 0;
    for (const line of this._lines.values()) total += line.lineTotalCents;
    return total;
  }
}
