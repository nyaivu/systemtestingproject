# NODE-MART Kiosk — a JavaScript testing practice ground

Name: Marvello Adwitya Nyahu
NIM: 2455011013
Class: D4 TRPL 5A

A cashier / kiosk app built specifically so you can practice
**unit testing**, **parametrized testing**, and **edge/boundary testing**
with [Vitest](https://vitest.dev) (the JS twin of pytest).

> **Money is integer cents, always.** JavaScript floats can't represent
> `0.1 + 0.2` — so `350` means $3.50. This isn't a compromise, it's the
> industry-standard JS money pattern, and the float traps around it
> (`toCents("")`, `0.1+0.2`, sub-cent strings) are built into the exercises.

```
src/                       the app (what you test)
├── products.js            catalog + EAN-13 barcode checksums
├── cart.js                quantities, limits, age checks, subtotal
├── pricing.js             coupons, BOGO, tax proration, loyalty, totals
├── payment.js             cash/card, change, split payments, toCents traps
├── terminal.js            flaky card device + retry/idempotency service
│                          ← the mocking playground (vi.fn / vi.spyOn)
├── inventory.js           stock ledger  ← contains ONE planted bug
└── receipt.js             pure formatting functions
cli.js                     interactive cashier app (npm run cli)
test/
├── fixtures.js            shared factories (the conftest.py of this repo)
├── cart.demo.test.js      DEMO: unit tests, toThrow ≈ pytest.raises
├── pricing.param.test.js  DEMO: it.each tables, rounding boundaries
├── payment.edge.test.js   DEMO: edge/boundary testing mindset
├── receipt.demo.test.js   DEMO: golden-output + end-to-end checkout flow
├── terminal.mock.demo.test.js  DEMO: vi.fn(), vi.spyOn(), scripted flakiness
├── inventory.bughunt.test.js   BUG HUNT: correct behavior → currently RED
└── practice/              TODO stubs for YOU to write (incl. terminal mocks)
```

## Setup

```bash
npm install
```

This installs Vitest, the test runner. Skip it if `node_modules/` exists.

## What you should see out of the box

```bash
npm test
Test Files  1 failed | 9 passed (10)
Tests       2 failed | 194 passed | 37 todo
```

- **194 passing demos** — unit, parametrize, edge, golden, and mocking handbook.
- **37 todos** — the practice stubs (`it.todo(...)`) waiting for you.
- **2 failures** — intentional: a bug hunt (below).

## Exercise roadmap

### 1. Bug hunt (start here)

`test/inventory.bughunt.test.js` encodes the _correct_ behavior of the stock
ledger. Two parametrized rows fail. Do **not** look at the implementation
yet:

1. Read the failing table rows. What input pattern is red?
2. Predict the bug in one sentence.
3. Open `src/inventory.js`, find the operator that proves you right.
4. Fix it. `npm test` should go fully green (except your todos).

The bug is a one-character boundary slip — exactly what real off-by-one
stock incidents look like.

### 2. Fill the practice stubs

```bash
npm run practice
```

Complete every TODO in `test/practice/`:

- `products.practice.test.js` — barcode corruption, catalog invariants, JS type traps
- `receipt.practice.test.js` — money formatting table, pagination edges, golden receipt
- `pricing.practice.test.js` — coupon stacking, tax proration, loyalty caps, rate tables
- `terminal.practice.test.js` — mocks/spies/fake-timers (see step 3 first)

Rule: compute the _expected value by hand_ before you print what the code
gives you. If they disagree, decide who's wrong — don't paste the actual
value into the test just to go green.

### 3. Mocks & spies (terminal layer)

`src/terminal.js` splits the card problem in two:

- `FlakyCardTerminal` — the "device": real timers, `Math.random()` declines,
  timeouts. **Untestable by design** — that's the point.
- `runCardCheckout` / `runCardRefund` — the logic: retries with exponential
  backoff, idempotency keys (retries must not double-charge), fail-fast
  validation, and the rule that **declines never retry**.

Read `test/terminal.mock.demo.test.js` for the patterns:

```js
const terminal = {
  charge: vi
    .fn()
    .mockRejectedValueOnce(new Error("TIMEOUT"))
    .mockResolvedValue({ status: "approved", authCode: "A1" }),
};
await runCardCheckout({ totalCents: 500, terminal, sleep: async () => {} });
<<<<<<< HEAD
<<<<<<< HEAD
expect(terminal.charge).toHaveBeenCalledTimes(2); // behavior
expect(terminal.charge).toHaveBeenCalledWith(
  500,
  expect.objectContaining({
    idempotencyKey: expect.any(String),
  }),
);
=======
=======
>>>>>>> a6c14af47d3e61bcf74ba731738dc1fef2da56c8
expect(terminal.charge).toHaveBeenCalledTimes(2);
expect(terminal.charge).toHaveBeenCalledWith(500, expect.objectContaining({
  idempotencyKey: expect.any(String),
}));
>>>>>>> 6fce75f37693ad93503854cfc4cf014995195aa9
```

Then do `test/practice/terminal.practice.test.js`: refund retries, backoff
schedule tables, contract violations, `vi.spyOn(Math, "random")` to tame the
real device, and a hard-mode `vi.useFakeTimers()` stub. Note the demo's
_Vitest 4 surprise_: `mockReset()` restores the constructor implementation —
older blog posts (and jest ≤29) say it blanks the function. Test the
library's real behavior, not the tutorial's memory.

### 4. Write your own (suggestions)
<<<<<<< HEAD
<<<<<<< HEAD

- `renderReceipt` has no demo coverage — write a golden test: assert the
  exact array of printed lines for a fixed order.
=======
- `test/receipt.demo.test.js` shows the golden pattern — now write one for
  a cart containing the tax-exempt milk, so the receipt renders WITHOUT a
  DISCOUNT line but WITH a loyalty line. Pin every string.
>>>>>>> 6fce75f37693ad93503854cfc4cf014995195aa9
=======
- `test/receipt.demo.test.js` shows the golden pattern — now write one for
  a cart containing the tax-exempt milk, so the receipt renders WITHOUT a
  DISCOUNT line but WITH a loyalty line. Pin every string.
>>>>>>> a6c14af47d3e61bcf74ba731738dc1fef2da56c8
- Invariant table: `payCash(t, t + x)` should always give change `x`.
- Mutation practice: flip `>=` to `>` in `pricing.applyCoupon`'s min-spend
  check, or change a rounding constant — do your tests die? A green suite
  after a mutation means your tests missed something.
- Add a real BOGO coupon kind _test-first_: write the `it.each` table of
  expected discounts, watch it fail, then implement it in `src/pricing.js`.
- Fuzz-lite: generate 100 random carts; assert `total >= 0` and
  `discount <= subtotal` always hold.

## pytest → Vitest cheat sheet

| pytest                                   | Vitest                                               |
| ---------------------------------------- | ---------------------------------------------------- |
| `@pytest.fixture` / conftest.py          | factory functions in `test/fixtures.js`              |
| `def test_x():`                          | `it("x", () => {...})`                               |
| `class TestX:`                           | `describe("X", () => {...})`                         |
| `@pytest.mark.parametrize`               | `it.each([[1,2],[3,4]])("...", fn)`                  |
| `pytest.raises(Err, match=..)`           | `expect(fn).toThrow(Err)` + `/regex/`                |
| `assert a == b`                          | `expect(a).toBe(b)` (values: `toEqual`)              |
| `pytest.skip("TODO")`                    | `it.todo("TODO")`                                    |
| `mocker` fixture / unittest.mock         | `vi.fn()`, `vi.spyOn(obj, "method")`                 |
| `mock.return_value` / `side_effect`      | `mockResolvedValue` / `mockRejectedValueOnce` chains |
| `mock.call_count` / `assert_called_with` | `toHaveBeenCalledTimes` / `toHaveBeenCalledWith`     |
| `freezegun` / `monkeypatch.setattr`      | `vi.useFakeTimers()` / `vi.spyOn(Math, "random")`    |
| `pytest -k boundary -x`                  | `npm test -- -t boundary`                            |
| Decimal money                            | integer cents + `roundDiv`                           |

## Playing with the app itself

```bash
npm run cli
> menu
> scan 3457 2
> id 1100
> coupon WELCOME10
> show
> pay cash 25.00
> pay card
> refund AUTH1 7.00
```

Type `help` inside the kiosk for the full command list. `scan` accepts a
barcode or its last 4 digits; `id` verifies age for the cider; `pay card`
goes through the FLAKY terminal, so watch it retry, decline, or succeed.

Note: the shipped `inventory.js` bug also bites the CLI — trying to buy the
_last_ units in stock (exactly all 20 of one item) errors out until you fix it.
