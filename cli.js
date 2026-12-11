import * as readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { Cart } from "./src/cart.js";
import { KioskError } from "./src/errors.js";
import { StockLedger } from "./src/inventory.js";
import { changeBreakdown, payCash, toCents } from "./src/payment.js";
import { COUPONS, calculateTotals, pointsEarned } from "./src/pricing.js";
import { CATALOG, getProduct } from "./src/products.js";
import { formatMoney, renderReceipt, transactionId } from "./src/receipt.js";
import { FlakyCardTerminal, runCardCheckout, runCardRefund } from "./src/terminal.js";
const STORE = "NODE-MART KIOSK";

const USAGE = [
  "menu                 list products, barcodes, coupons",
  "scan <barcode> [qty] add item by scanning (last 4 SKU digits work too)",
  "add <sku> [qty]      same as scan",
  "remove <sku>         take the line out of the cart",
  "id <sku>             verify age for a restricted item",
  "coupon <CODE>        queue a coupon for this transaction",
  "show                 print the cart + running totals",
  "pay cash <amount>    tender cash, e.g. pay cash 25.00",
  "pay card             tender via the (flaky) card terminal",
  "refund <auth> <amt>  refund a card payment",
  "quit                 leave the kiosk",
].join("\n");
const terminal = new FlakyCardTerminal();
function resolveSku(token) {
  if (CATALOG.has(token)) return token;
  const matches = [...CATALOG.keys()].filter((sku) => sku.endsWith(token));
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) throw new KioskError(`ambiguous suffix ${token}: ${matches}`);
  throw new KioskError(`no such product: ${token}`);
}
function menu() {
  console.log(`\n${"ITEM".padEnd(26)}${"SKU (last 4)".padStart(13)}${"PRICE".padStart(9)}`);
  console.log("-".repeat(48));
  for (const [sku, p] of CATALOG) {
    const tags = [];
    if (p.taxExempt) tags.push("no-tax");
    if (p.ageRestricted) tags.push("21+");
    if (p.maxPerTxn !== null) tags.push(`max${p.maxPerTxn}`);
    const suffix = tags.length ? ` [${tags.join(",")}]` : "";
    console.log(`${p.name.padEnd(26)}${sku.slice(-4).padStart(13)}${(p.priceCents / 100).toFixed(2).padStart(9)}${suffix}`);
  }
  console.log(`Coupons: ${[...COUPONS.keys()].sort().join(", ")}`);
}
function show(cart, coupons, ledger) {
  if (cart.isEmpty) {
    console.log("(cart is empty)");
    return;
  }
  const t = calculateTotals(cart, { coupons });
  console.log(`${"ITEM".padEnd(26)}${"QTY".padStart(4)}${"LINE".padStart(10)}`);
  for (const line of cart.lines) {
    console.log(`${line.product.name.padEnd(26)}${String(line.qty).padStart(4)}` +
      `${formatMoney(line.lineTotalCents).padStart(10)}  (stock ${ledger.stockOf(line.product.sku)})`);
  }
  console.log("-".repeat(42));
  for (const [label, v] of [["subtotal", t.subtotal], ["discount", t.discount], ["tax", t.tax], ["TOTAL", t.total]]) {
    console.log(`${label.padEnd(26)}${formatMoney(v).padStart(10)}`);
  }
}
function finish(cart, coupons, ledger, tenderedCents, changeCents) {
  const t = calculateTotals(cart, { coupons });
  const now = new Date();
  const items = cart.lines.map((l) => ({
    name: l.product.name, qty: l.qty, lineTotalCents: l.lineTotalCents,
  }));
  console.log(renderReceipt({
    store: STORE,
    txn: transactionId(now),
    when: now,
    items,
    subtotalCents: t.subtotal,
    discountCents: t.discount,
    taxCents: t.tax,
    totalCents: t.total,
    tenderedCents,
    changeCents,
    earnedPoints: pointsEarned(t.total),
  }).join("\n"));
  if (changeCents > 0) console.log("your change:", changeBreakdown(changeCents));
  cart.clear();
  coupons.length = 0;
}
function main() {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  const cart = new Cart();
  const coupons = [];
  const ledger = new StockLedger(Object.fromEntries([...CATALOG.keys()].map((s) => [s, 20])));
  console.log(`Welcome to ${STORE}. Type 'menu' to see products, 'help' for commands.`);
  let closed = false;
  rl.setPrompt("\n> ");
  rl.prompt();
  rl.on("line", async (rawLine) => {
    const raw = rawLine.trim();
    if (raw) {
      const [cmd, ...args] = raw.split(/\s+/);
      try {
        switch (cmd.toLowerCase()) {
          case "help":
            console.log(USAGE);
            break;
          case "menu":
            menu();
            break;
          case "scan":
          case "add": {
            const qty = args.length > 1 ? Number(args[1]) : 1;
            const sku = resolveSku(args[0]);
            ledger.reserve(sku, qty);
            cart.add(sku, qty);
            console.log(`added ${getProduct(sku).name} x${qty}`);
            break;
          }
          case "remove": {
            const sku = resolveSku(args[0]);
            const qty = cart.lines.find((l) => l.product.sku === sku)?.qty ?? 0;
            if (qty) ledger.release(sku, qty);
            cart.remove(sku);
            console.log("removed");
            break;
          }
          case "id":
            cart.verifyAge(resolveSku(args[0]));
            console.log("ID verified");
            break;
          case "coupon": {
            const code = args[0].toUpperCase();
            if (!COUPONS.has(code)) throw new KioskError(`unknown coupon ${code}`);
            coupons.push(code);
            console.log(`coupon ${code} queued`);
            break;
          }
          case "show":
            show(cart, coupons, ledger);
            break;
          case "pay": {
            const t = calculateTotals(cart, { coupons });
            if (args[0] === "card") {
              const r = await runCardCheckout({ totalCents: t.total, terminal });
              if (!r.ok) {
                console.log(`!! card ${r.reason}` +
                  (r.declineCode ? ` (${r.declineCode})` : "") +
                  ` after ${r.attempts} attempt(s)`);
              } else {
                console.log(`approved, auth ${r.authCode}, ${r.attempts} attempt(s)`);
                finish(cart, coupons, ledger, t.total, 0);
              }
            } else if (args[0] === "cash") {
              const tendered = toCents(args[1]);
              const change = payCash(t.total, tendered);
              finish(cart, coupons, ledger, tendered, change);
            } else {
              console.log("usage: pay cash <amount> | pay card");
            }
            break;
          }
          case "refund": {
            const r = await runCardRefund({
              authCode: args[0], amountCents: toCents(args[1]), terminal,
            });
            console.log(r.ok ? `refunded, ref ${r.authCode}` : `!! refund ${r.reason}`);
            break;
          }
          case "quit":
          case "exit":
            closed = true;
            rl.close();
            return;
          default:
            console.log("unknown command — try 'help'");
        }
      } catch (err) {
        if (err instanceof KioskError || err instanceof TypeError || err instanceof RangeError) {
          console.log(`!! ${err.message}`);
        } else {
          throw err;
        }
      }
    }
    if (!closed) rl.prompt();
  });
  rl.on("close", () => {
    closed = true;
    console.log("bye");
  });
}
main();
