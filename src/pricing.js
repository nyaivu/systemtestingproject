import { CouponError } from "./errors.js";
export const DEFAULT_TAX_BPS = 825;
export const POINTS_PER_DOLLAR = 10;
export const REDEEM_POINTS_PER_DOLLAR = 100;
export function roundDiv(n, d) {
  if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) {
    throw new TypeError(`roundDiv needs integers, d != 0; got ${n}, ${d}`);
  }
  const sign = Math.sign(n * d) || 1;
  const a = Math.abs(n);
  const b = Math.abs(d);
  return sign * Math.floor(a / b + 0.5);
}
export const COUPONS = new Map([
  ["WELCOME10", { code: "WELCOME10", kind: "percent", value: 10, minSubtotalCents: 0, validUntil: null }],
  ["SAVE5", { code: "SAVE5", kind: "fixed", value: 500, minSubtotalCents: 2500, validUntil: null }],
  ["HALFOFF", { code: "HALFOFF", kind: "percent", value: 50, minSubtotalCents: 0, validUntil: null }],
  ["SUMMER", { code: "SUMMER", kind: "fixed", value: 300, minSubtotalCents: 0, validUntil: "2026-08-31" }],
  ["EXPIRED1", { code: "EXPIRED1", kind: "percent", value: 20, minSubtotalCents: 0, validUntil: "2025-01-01" }],
]);
export function applyCoupon(cart, code, today) {
  const coupon = COUPONS.get(code);
  if (!coupon) {
    throw new CouponError(`unknown coupon: ${JSON.stringify(code)}`);
  }
  const subtotal = cart.subtotalCents;
  if (coupon.validUntil !== null && today > coupon.validUntil) {
    throw new CouponError(`coupon ${code} expired ${coupon.validUntil}`);
  }
  if (subtotal < coupon.minSubtotalCents) {
    throw new CouponError(`${code} requires subtotal >= ${coupon.minSubtotalCents} cents`);
  }
  let discount;
  if (coupon.kind === "percent") {
    discount = roundDiv(subtotal * coupon.value, 100);
  } else if (coupon.kind === "fixed") {
    discount = coupon.value;
  } else {
    throw new CouponError(`unsupported coupon kind ${coupon.kind}`);
  }
  return Math.min(discount, subtotal);
}
export function bogoDiscount(unitCents, qty, buy = 2, get = 1) {
  if (!Number.isInteger(qty) || qty < 0) {
    throw new RangeError("qty cannot be negative");
  }
  if (!Number.isInteger(buy) || buy <= 0 || !Number.isInteger(get) || get < 0) {
    throw new RangeError("buy must be >= 1, get must be >= 0");
  }
  const freeUnits = Math.floor(qty / (buy + get)) * get;
  return unitCents * freeUnits;
}
export function computeTax(cart, rateBps = DEFAULT_TAX_BPS) {
  let taxable = 0;
  for (const line of cart.lines) {
    if (!line.product.taxExempt) taxable += line.lineTotalCents;
  }
  return roundDiv(taxable * rateBps, 10000);
}
export function pointsEarned(totalCents) {
  if (!Number.isInteger(totalCents) || totalCents < 0) {
    throw new RangeError("total cannot be negative");
  }
  return Math.floor((totalCents * POINTS_PER_DOLLAR) / 100);
}
export function redeem(points) {
  if (!Number.isInteger(points) || points < 0) {
    throw new RangeError("points cannot be negative");
  }
  return roundDiv(points * 100, REDEEM_POINTS_PER_DOLLAR);
}
export function calculateTotals(cart, {
  coupons = [],
  today = new Date().toISOString().slice(0, 10),
  taxBps = DEFAULT_TAX_BPS,
  loyaltyPoints = 0,
} = {}) {
  const subtotal = cart.subtotalCents;
  let discount = 0;
  for (const code of coupons) {
    discount += applyCoupon(cart, code, today);
  }
  if (loyaltyPoints > 0) discount += redeem(loyaltyPoints);
  discount = Math.min(discount, subtotal);
  let taxable = 0;
  if (subtotal > 0) {
    for (const line of cart.lines) {
      if (line.product.taxExempt) continue;
      taxable += line.lineTotalCents - roundDiv(discount * line.lineTotalCents, subtotal);
    }
  }
  const tax = roundDiv(taxable * taxBps, 10000);
  return { subtotal, discount, taxable, tax, total: subtotal - discount + tax };
}
