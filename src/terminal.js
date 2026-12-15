import { PaymentError } from "./errors.js";
import { payCard } from "./payment.js";
export const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));
const APPROVED = (authCode = null) => ({ status: "approved", authCode });
const DECLINED = (reason) => ({ status: "declined", reason });
export class FlakyCardTerminal {
  async charge(amountCents, { idempotencyKey } = {}) {
    await defaultSleep(30);
    const r = Math.random();
    if (r < 0.05) throw new Error("TIMEOUT");
    if (r < 0.1) throw new Error("NETWORK_DOWN");
    if (r < 0.25) return DECLINED("INSUFFICIENT_FUNDS");
    return APPROVED(`AUTH${Math.floor(Math.random() * 1e6)}`);
  }
  async refund(authCode, amountCents) {
    await defaultSleep(30);
    if (Math.random() < 0.1) throw new Error("TIMEOUT");
    return APPROVED(`REF${Math.floor(Math.random() * 1e6)}`);
  }
}
let keyCounter = 0;
export function makeIdempotencyKey() {
  keyCounter += 1;
  return `K${Date.now()}-${keyCounter}`;
}
async function attemptLoop(call, { retries, backoffMs, sleep }) {
  if (!Number.isInteger(retries) || retries < 1) {
    throw new RangeError("retries must be a positive integer");
  }
  let lastError = null;
  for (let attempt = 1; attempt <= retries; attempt++) {
    if (attempt > 1) await sleep(backoffMs * 2 ** (attempt - 2));
    try {
      return {
        result: await call(attempt),
        attempts: attempt,
        exhausted: false,
        lastError,
      };
    } catch (err) {
      lastError = err;
    }
  }
  return { result: null, attempts: retries, exhausted: true, lastError };
}
function classify({ result, attempts, exhausted, lastError }) {
  if (exhausted) {
    return {
      ok: false,
      reason: "unreachable",
      attempts,
      error: lastError ? lastError.message : "unknown",
    };
  }
  if (result && result.status === "approved") {
    return { ok: true, authCode: result.authCode ?? null, attempts };
  }
  if (result && result.status === "declined") {
    return {
      ok: false,
      reason: "declined",
      declineCode: result.reason ?? null,
      attempts,
    };
  }
  return { ok: false, reason: "malformed", attempts };
}
export async function runCardCheckout({
  totalCents,
  terminal,
  idempotencyKey = makeIdempotencyKey(),
  retries = 3,
  backoffMs = 200,
  sleep = defaultSleep,
}) {
  const p = payCard(totalCents);
  const outcome = await attemptLoop(
    () => terminal.charge(p.amountCents, { idempotencyKey }),
    { retries, backoffMs, sleep },
  );
  return classify(outcome);
}
export async function runCardRefund({
  authCode,
  amountCents,
  terminal,
  retries = 3,
  backoffMs = 200,
  sleep = defaultSleep,
}) {
  if (typeof authCode !== "string" || authCode.length === 0) {
    throw new PaymentError("refund needs an authCode");
  }
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new PaymentError("refund amount must be positive integer cents");
  }
  const outcome = await attemptLoop(
    () => terminal.refund(authCode, amountCents),
    { retries, backoffMs, sleep },
  );
  return classify(outcome);
}
