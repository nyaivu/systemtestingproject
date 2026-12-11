import { describe, expect, it, vi } from "vitest";
import { PaymentError } from "../../src/errors.js";
import { runCardCheckout, runCardRefund } from "../../src/terminal.js";
const okTerminal = () => ({
  charge: vi.fn(async () => ({ status: "approved", authCode: "AUTHX" })),
});
const instant = async () => {};
describe("refund validation (write the fakes yourself)", () => {
  it.todo("empty authCode throws PaymentError, refund never called");
  it.todo("non-integer / zero / negative amountCents are refused");
});
describe("refund retry behavior", () => {
  it.todo("timeout once then approved -> attempts 2, one backoff wait");
  it.todo("declined refund does not retry");
  it.todo("3 retries exhausted -> unreachable with the LAST error message");
});
describe("backoff schedule — it.each the retries", () => {
  it.each([
    [1, []],
    [2, [200]],
  ])("retries=%i waits %j", async (retries, expected) => {
    if (retries > 2) return;
  });
  it.todo("custom backoffMs scales the schedule");
});
describe("terminal contract violations", () => {
  it.todo("charge resolving undefined is reported as malformed, attempts 1");
  it.todo("charge resolving { } (no status) is malformed");
  it.todo("charge returning a promise that never rejects but hangs? no — instead: " +
          "charge throwing a NON-Error value still counts as unreachable");
});
describe("fake timers (the hard-mode version)", () => {
  it.todo("drive REAL defaultSleep with vi.useFakeTimers()", async () => {
  });
});
describe("spying instead of mocking", () => {
  it.todo("spy on an object's charge, keep its behavior, assert it ran");
  it.todo("spy Math.random to force FlakyCardTerminal to approve, then RESTORE it");
});
