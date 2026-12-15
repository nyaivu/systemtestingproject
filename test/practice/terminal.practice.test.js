import { afterEach, describe, expect, it, vi } from "vitest";
import { PaymentError } from "../../src/errors.js";
import {
  FlakyCardTerminal,
  makeIdempotencyKey,
  runCardCheckout,
  runCardRefund,
} from "../../src/terminal.js";

const okTerminal = () => ({
  charge: vi.fn(async () => ({ status: "approved", authCode: "AUTHX" })),
  refund: vi.fn(async () => ({ status: "approved", refundId: "REFX" })),
});
const instant = async () => {};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("refund validation (write the fakes yourself)", () => {
  it("empty authCode throws PaymentError, refund never called", async () => {
    const terminal = okTerminal();

    for (const badAuth of ["", null, undefined, 123]) {
      await expect(
        runCardRefund({
          authCode: badAuth,
          amountCents: 500,
          terminal,
          sleep: instant,
        }),
      ).rejects.toThrow(PaymentError);
    }

    expect(terminal.refund).not.toHaveBeenCalled();
  });

  it("non-integer / zero / negative amountCents are refused", async () => {
    const terminal = okTerminal();

    for (const badAmount of [0, -1, -500, 12.5, NaN, "500"]) {
      await expect(
        runCardRefund({
          authCode: "AUTH1",
          amountCents: badAmount,
          terminal,
          sleep: instant,
        }),
      ).rejects.toThrow(PaymentError);
    }

    expect(terminal.refund).not.toHaveBeenCalled();
  });

  it("invalid retries throws RangeError and malformed refund reply is reported", async () => {
    const terminal = okTerminal();
    await expect(
      runCardRefund({
        authCode: "AUTH1",
        amountCents: 500,
        terminal,
        retries: 0,
        sleep: instant,
      }),
    ).rejects.toThrow(RangeError);

    const malformedTerminal = {
      refund: vi.fn(async () => ({})),
    };
    const res = await runCardRefund({
      authCode: "AUTH1",
      amountCents: 500,
      terminal: malformedTerminal,
      sleep: instant,
    });
    expect(res).toEqual({
      ok: false,
      reason: "malformed",
      attempts: 1,
    });
  });
});

describe("refund retry behavior", () => {
  it("timeout once then approved -> attempts 2, one backoff wait", async () => {
    const waits = [];
    const terminal = {
      refund: vi
        .fn()
        .mockRejectedValueOnce(new Error("TIMEOUT"))
        .mockResolvedValueOnce({ status: "approved", authCode: "REF-OK" }),
    };

    const res = await runCardRefund({
      authCode: "AUTH1",
      amountCents: 500,
      terminal,
      retries: 3,
      backoffMs: 200,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });

    expect(res).toEqual({
      ok: true,
      authCode: "REF-OK",
      attempts: 2,
    });
    expect(waits).toEqual([200]);
  });

  it("declined refund does not retry", async () => {
    const sleep = vi.fn(instant);
    const terminal = {
      refund: vi.fn(async () => ({
        status: "declined",
        reason: "ALREADY_REFUNDED",
      })),
    };

    const res = await runCardRefund({
      authCode: "AUTH1",
      amountCents: 500,
      terminal,
      retries: 3,
      sleep,
    });

    expect(res).toEqual({
      ok: false,
      reason: "declined",
      declineCode: "ALREADY_REFUNDED",
      attempts: 1,
    });
    expect(terminal.refund).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("3 retries exhausted -> unreachable with the LAST error message", async () => {
    const terminal = {
      refund: vi
        .fn()
        .mockRejectedValueOnce(new Error("first error"))
        .mockRejectedValueOnce(new Error("second error"))
        .mockRejectedValueOnce(new Error("last error")),
    };

    const res = await runCardRefund({
      authCode: "AUTH1",
      amountCents: 500,
      terminal,
      retries: 3,
      sleep: instant,
    });

    expect(res).toEqual({
      ok: false,
      reason: "unreachable",
      attempts: 3,
      error: "last error",
    });
  });
});

describe("backoff schedule — it.each the retries", () => {
  it.each([
    [1, []],
    [2, [200]],
    [3, [200, 400]],
    [4, [200, 400, 800]],
  ])("retries=%i waits %j", async (retries, expected) => {
    const waits = [];
    const terminal = {
      charge: vi.fn(async () => {
        throw new Error("NETWORK_DOWN");
      }),
    };

    const res = await runCardCheckout({
      totalCents: 1000,
      terminal,
      retries,
      backoffMs: 200,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });

    expect(res.ok).toBe(false);
    expect(res.reason).toBe("unreachable");
    expect(res.attempts).toBe(retries);
    expect(waits).toEqual(expected);
  });

  it("custom backoffMs scales the schedule", async () => {
    const waits = [];
    const terminal = {
      charge: vi.fn(async () => {
        throw new Error("TIMEOUT");
      }),
    };

    await runCardCheckout({
      totalCents: 1000,
      terminal,
      retries: 3,
      backoffMs: 50,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });

    expect(waits).toEqual([50, 100]);
  });
});

describe("terminal contract violations", () => {
  it("charge resolving undefined is reported as malformed, attempts 1", async () => {
    const terminal = {
      charge: vi.fn(async () => undefined),
    };

    const res = await runCardCheckout({
      totalCents: 1000,
      terminal,
      sleep: instant,
    });

    expect(res).toEqual({
      ok: false,
      reason: "malformed",
      attempts: 1,
    });
  });

  it("charge resolving { } (no status) is malformed", async () => {
    const terminal = {
      charge: vi.fn(async () => ({})),
    };

    const res = await runCardCheckout({
      totalCents: 1000,
      terminal,
      sleep: instant,
    });

    expect(res).toEqual({
      ok: false,
      reason: "malformed",
      attempts: 1,
    });
  });

  it(
    "charge returning a promise that never rejects but hangs? no — instead: " +
      "charge throwing a NON-Error value still counts as unreachable",
    async () => {
      const terminal = {
        charge: vi.fn(async () => {
          throw "socket closed";
        }),
      };

      const res = await runCardCheckout({
        totalCents: 1000,
        terminal,
        retries: 2,
        sleep: instant,
      });

      expect(res.ok).toBe(false);
      expect(res.reason).toBe("unreachable");
      expect(res.attempts).toBe(2);
    },
  );
});

describe("fake timers (the hard-mode version)", () => {
  it("drive REAL defaultSleep with vi.useFakeTimers()", async () => {
    vi.useFakeTimers();

    const terminal = {
      charge: vi
        .fn()
        .mockRejectedValueOnce(new Error("TIMEOUT"))
        .mockResolvedValueOnce({ status: "approved", authCode: "AUTH-FAKE" }),
    };

    const promise = runCardCheckout({
      totalCents: 1000,
      terminal,
      retries: 2,
      backoffMs: 250,
    });

    await vi.advanceTimersByTimeAsync(250);
    const res = await promise;

    expect(res).toEqual({
      ok: true,
      authCode: "AUTH-FAKE",
      attempts: 2,
    });
  });
});

describe("spying instead of mocking", () => {
  it("spy on an object's charge, keep its behavior, assert it ran", async () => {
    const realTerminal = {
      async charge(amountCents, meta) {
        return {
          status: "approved",
          authCode: `AUTH-${amountCents}-${meta.idempotencyKey}`,
        };
      },
    };
    const spy = vi.spyOn(realTerminal, "charge");

    const res = await runCardCheckout({
      totalCents: 750,
      terminal: realTerminal,
      idempotencyKey: "KEY-1",
      sleep: instant,
    });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(750, { idempotencyKey: "KEY-1" });
    expect(res).toEqual({
      ok: true,
      authCode: "AUTH-750-KEY-1",
      attempts: 1,
    });
  });

  it("spy Math.random to force FlakyCardTerminal to approve, then RESTORE it", async () => {
    const originalRandom = Math.random;
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.9);

    const terminal = new FlakyCardTerminal();
    const chargePromise = terminal.charge(1200, { idempotencyKey: "K-TEST" });
    // Advance past FlakyCardTerminal's 30ms sleep if fake timers aren't used; with real timers it's 30ms
    const chargeRes = await chargePromise;
    expect(chargeRes.status).toBe("approved");

    const refundRes = await terminal.refund(chargeRes.authCode, 1200);
    expect(refundRes.status).toBe("approved");

    randomSpy.mockRestore();
    expect(Math.random).toBe(originalRandom);
  });

  it("makeIdempotencyKey generates unique formatted keys", () => {
    const k1 = makeIdempotencyKey();
    const k2 = makeIdempotencyKey();

    expect(k1).toMatch(/^K\d+-\d+$/);
    expect(k2).toMatch(/^K\d+-\d+$/);
    expect(k1).not.toBe(k2);

    const n1 = Number(k1.split("-")[1]);
    const n2 = Number(k2.split("-")[1]);
    expect(n2).toBe(n1 + 1);
  });
});
