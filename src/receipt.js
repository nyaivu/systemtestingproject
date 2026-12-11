export function formatMoney(cents) {
  if (!Number.isInteger(cents)) {
    throw new TypeError(`formatMoney needs integer cents, got ${JSON.stringify(cents)}`);
  }
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = String(Math.floor(abs / 100));
  const rem = String(abs % 100).padStart(2, "0");
  const grouped = dollars.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}$${grouped}.${rem}`;
}
export function transactionId(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `TXN-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
         `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}
export function paginate(lines, perPage) {
  if (!Number.isInteger(perPage) || perPage <= 0) {
    throw new RangeError("per_page must be a positive int");
  }
  if (lines.length === 0) return [[]];
  const pages = [];
  for (let i = 0; i < lines.length; i += perPage) {
    pages.push(lines.slice(i, i + perPage));
  }
  return pages;
}
const pad = (s, n) => String(s).padEnd(n);
const rpad = (s, n) => String(s).padStart(n);
const center = (s, n, ch = " ") => {
  const left = Math.floor((n - s.length) / 2);
  const right = n - s.length - left;
  return ch.repeat(Math.max(left, 0)) + s + ch.repeat(Math.max(right, 0));
};
export function renderReceipt({
  store, txn, when, items,
  subtotalCents, discountCents, taxCents, totalCents,
  tenderedCents, changeCents, earnedPoints = 0,
}) {
  const whenStr = [
    when.getFullYear(),
    String(when.getMonth() + 1).padStart(2, "0"),
    String(when.getDate()).padStart(2, "0"),
  ].join("-") + " " + [
    String(when.getHours()).padStart(2, "0"),
    String(when.getMinutes()).padStart(2, "0"),
  ].join(":");
  const out = [
    center(store, 40, "="),
    txn,
    whenStr,
    "-".repeat(40),
  ];
  items.forEach((it, i) => {
    const left = pad(`${i + 1}. ${it.name} x${it.qty}`, 28);
    out.push(left + rpad(formatMoney(it.lineTotalCents), 12));
  });
  out.push("-".repeat(40));
  out.push(pad("SUBTOTAL", 28) + rpad(formatMoney(subtotalCents), 12));
  if (discountCents > 0) {
    out.push(pad("DISCOUNT", 28) + rpad("-" + formatMoney(discountCents), 12));
  }
  out.push(pad("TAX", 28) + rpad(formatMoney(taxCents), 12));
  out.push(pad("TOTAL", 28) + rpad(formatMoney(totalCents), 12));
  out.push(pad("TENDERED", 28) + rpad(formatMoney(tenderedCents), 12));
  out.push(pad("CHANGE", 28) + rpad(formatMoney(changeCents), 12));
  if (earnedPoints > 0) out.push(`+${earnedPoints} loyalty points`);
  out.push(center("Thank you!", 40, "="));
  return out;
}
