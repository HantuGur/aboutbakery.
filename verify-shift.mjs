import assert from "node:assert/strict";
import {
  shift,
  shiftInput,
  resolveShift,
  nextCheck,
  impact,
} from "./app/shift.ts";
import { inputSchema, think, blankMeter } from "./app/api/rona/brain.ts";
import { transact } from "./app/stage.ts";
import { assess } from "./app/agent.ts";
import { outcome } from "./app/mission.ts";
import { sum } from "./app/core.ts";
const d = shift(12, 15, true);
assert.equal(assess(d.s).count - assess(shift(0, 15, true).s).count, 12);
assert.ok(assess(d.s).count > assess(shift(12, 15, false).s).count);
assert.throws(() => shift(-1, 10, true));
const sell = {
  tool: "inspect_stock",
  goal: "sale",
  products: [0, 1],
  initial: 10,
  stop: null,
  cap: null,
  margin: null,
  reason: "Promo",
};
const review = {
  ...sell,
  tool: "evaluate_offer",
  goal: "review",
  products: [],
  initial: null,
  strategy: "bundle",
};
const original = structuredClone(d);
assert.deepEqual(resolveShift(d, sell, false).s, d.s);
const start = resolveShift(d, sell, true).s;
assert.deepEqual(d, original);
assert.equal(impact(start, start.mission).covered, 0);
const check = { ...d, s: nextCheck(start) };
assert.equal(check.s.simMinute, 1110);
assert.equal(check.s.mission.pending.bundle, true);
assert.equal(start.mission.pending, undefined);
assert.equal(shiftInput(check).promo.options, "bundle");
assert.ok(shiftInput(check).promo.targetNow > 0);
assert.throws(() =>
  resolveShift(check, { ...review, strategy: "adjust" }, true),
);
const rejected = resolveShift(check, review, false).s;
assert.equal(rejected.mission.pending, undefined);
assert.equal(rejected.mission.plans.length, 1);
const approved = resolveShift(check, review, true).s;
assert.equal(approved.mission.plans.length, 2);
const paid = transact(approved);
const a = impact(paid, paid.mission);
assert.equal(a.sold, 2);
assert.equal(
  a.covered,
  sum(paid.mission.initial, (l) => l.cost),
);
assert.equal(a.left, a.cost - a.covered);
assert.equal(a.profit, a.revenue - a.covered);
assert.equal(a.revenue, paid.mission.demoReceipt.price);
assert.equal(outcome(approved, approved.mission).sold, 0);
const check2 = { ...d, s: nextCheck(paid) };
assert.equal(shiftInput(check2).promo.sold, 2);
assert.equal(shiftInput(check2).promo.minutes, 60);
assert.equal(shiftInput(check2).promo.bundled, true);
assert.equal(
  resolveShift(check2, { ...review, strategy: "keep" }, true).s.mission.plans
    .length,
  2,
);
assert.throws(() => nextCheck({ ...start, simMinute: undefined }));
for (const cap of [5, 15]) {
  const base = shift(10, cap, false);
  const first = resolveShift(base, { ...sell, products: [0] }, true).s;
  const changed = { ...base, s: nextCheck(first) };
  const payload = inputSchema.parse(shiftInput(changed));
  const expected = cap === 5 ? "keep" : "adjust";
  assert.equal(payload.promo.options, expected);
  let i = 0;
  const advice = await think(
    payload,
    "test",
    blankMeter(),
    async (url, opt) => {
      const body = JSON.parse(opt.body);
      if (i === 1) {
        assert.ok(
          body.tools[0].parameters.properties.strategy.enum.includes(expected),
        );
        assert(
          !body.tools[0].parameters.properties.strategy.enum.includes("bundle"),
        );
        assert.equal(
          JSON.parse(body.input.at(-1).output).promo.target,
          first.mission.initial[0].qty,
        );
      }
      const { tool, ...plan } = review;
      const call = {
        type: "function_call",
        call_id: "f" + i,
        name: i ? "propose_action" : "evaluate_offer",
        arguments: JSON.stringify(i ? { ...plan, strategy: expected } : {}),
      };
      i++;
      return Response.json({ status: "completed", output: [call] });
    },
  );
  assert.equal(i, 2);
  const final = resolveShift(changed, advice, true).s;
  assert.equal(final.mission.plans.length, cap === 5 ? 1 : 2);
  assert.equal(outcome(final, final.mission).current.lines[0].off, cap);
}
console.log(
  "Shift OK · custom inputs, approvals, cap, keep, adjust, bundle, second evaluation, ledger, isolation",
);
