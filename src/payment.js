import { PaymentError } from "./errors.js";
export const CARD_DECLINE_THRESHOLD_CENTS = 1_000_000;
export const DENOMS = [
  ["$20", 2000], ["$10", 1000], ["$5", 500], ["$1", 100],
  ["quarter", 25], ["dime", 10], ["nickel", 5], ["penny", 1],
];
export function toCents(amount) {
  if (amount === null || amount === undefined ||
      (typeof amount === "string" && amount.trim() === "")) {
    throw new PaymentError(`${JSON.stringify(amount)} is not a valid amount`);
  }
  const n = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(n)) {
    throw new PaymentError(`${JSON.stringify(amount)} is not a valid amount`);
  }
  const cents = n * 100;
  if (Math.abs(cents - Math.round(cents)) > 1e-9) {
    throw new PaymentError(`${JSON.stringify(amount)} is not a valid cent amount`);
  }
  return Math.round(cents);
}
export function payment(kind, amountCents) {
  if (!Number.isInteger(amountCents)) {
    throw new PaymentError(`amount must be integer cents, got ${amountCents}`);
  }
  return Object.freeze({ kind, amountCents });
}
export function payCard(totalCents) {
  if (totalCents <= 0) {
    throw new PaymentError("cannot charge a card zero or negative amounts");
  }
  if (totalCents > CARD_DECLINE_THRESHOLD_CENTS) {
    throw new PaymentError(`card declined over limit (${CARD_DECLINE_THRESHOLD_CENTS})`);
  }
  return payment("card", totalCents);
}
export function payCash(totalCents, tenderedCents) {
  if (tenderedCents <= 0) {
    throw new PaymentError("tendered amount must be positive");
  }
  if (totalCents < 0) {
    throw new PaymentError("total cannot be negative");
  }
  const change = tenderedCents - totalCents;
  if (change < 0) {
    throw new PaymentError(`insufficient cash, short by ${-change} cents`);
  }
  return change;
}
export function changeBreakdown(changeCents) {
  if (!Number.isInteger(changeCents) || changeCents < 0) {
    throw new PaymentError("change must be a non-negative integer of cents");
  }
  let remaining = changeCents;
  const out = {};
  for (const [label, cents] of DENOMS) {
    const count = Math.floor(remaining / cents);
    remaining %= cents;
    if (count > 0) out[label] = count;
  }
  return out;
}
export function splitPay(totalCents, payments) {
  let owed = totalCents;
  for (const p of payments) {
    if (p.amountCents <= 0) {
      throw new PaymentError(`payment must be positive, got ${p.amountCents}`);
    }
    owed -= p.amountCents;
  }
  return Math.max(owed, 0);
}
