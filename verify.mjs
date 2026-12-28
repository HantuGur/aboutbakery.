import { sample, plan, status, record, date, active } from "./app/core.ts";
import assert from "node:assert/strict";
for (let k = 0; k < 3; k++) {
  let s = sample(k),
    r = plan(s, 3000000, 30, 15, []);
  console.log(s.name, r.lines.length, r.history);
  assert(r.lines.length > 0);
  for (let x of r.lines) {
    assert(x.price >= x.cost / 0.9);
    assert(x.off <= 15);
  }
  let c = { id: "c", end: date(10), closed: false, lines: r.lines };
  s.plans.unshift(c);
  let p = s.products.find((x) => x.id === c.lines[0].id),
    q = p.qty;
  assert.throws(() => record(s, p, q + 1, c));
  record(s, p, 1, c);
  assert.equal(p.qty, q - 1);
  assert.equal(c.lines[0].sold, 1);
  p.exp = date();
  assert.equal(status(p, s), 3);
  assert.throws(() => record(s, p, 1, c));
}
import { bundleOffers, sellBundle, readGoal } from "./app/core.ts";
assert.deepEqual(readGoal("Rp2.500.000 dalam 30 hari, diskon 12%", 20), {
  target: 2500000,
  days: 30,
  limit: 12,
});
assert.equal(readGoal("1,2 juta", 10).target, 1200000);
assert.throws(() => readGoal("3 juta diskon 70%", 10));
const shop = sample(),
  bundle = bundleOffers(
    shop,
    plan(shop, 5000000, 14, 15, []).lines,
    5000000,
  )[0];
const testPlan = {
  id: "bp",
  bundle: true,
  lines: bundle.lines,
  end: date(3),
  closed: false,
};
shop.plans.unshift(testPlan);
assert.throws(() => sellBundle(shop, testPlan, 1000));
sellBundle(shop, testPlan, 1);
assert.deepEqual(
  testPlan.lines.map((l) => l.sold),
  [1, 1],
);
console.log("OK");
import { bakery, menu, checkout, newBill } from "./app/core.ts";
const b = bakery(),
  [cr, ch] = menu(b),
  cart = { [cr.key]: 2, [ch.key]: 1 },
  bill = newBill("Tunai", 100000, "Tes");
const total = cr.price * 2 + ch.price;
assert.throws(() =>
  checkout(b, { ...cart, [ch.key]: ch.left + 1 }, bill, total),
);
assert.throws(() => checkout(b, cart, { ...bill, paid: 1 }, total));
assert.throws(() => checkout(b, cart, bill, total + 1));
assert.equal(b.products[0].qty, cr.left);
checkout(b, cart, bill, total);
assert.throws(() => checkout(b, cart, bill, total));
assert.equal(b.products[0].qty, cr.left - 2);
assert.equal(b.products[1].qty, ch.left - 1);
assert.equal(menu(b)[0].left, b.products[0].qty);
assert.equal(b.sales.filter((x) => x.bill?.no === bill.no).length, 2);
assert.equal(bill.paid - total, 30000);
b.products[1].exp = date();
assert.equal(menu(b)[1].left, 0);
assert.throws(() => checkout(b, cart, newBill("Tunai", 100000, ""), total));
assert.equal(b.products[0].qty, cr.left - 2);
const pack = menu(shop).find((i) => i.bundle);
checkout(shop, { [pack.key]: 1 }, newBill("QRIS", pack.price, ""), pack.price);
assert.deepEqual(
  testPlan.lines.map((l) => l.sold),
  [2, 2],
);
console.log("Bakery OK");
import {
  assess,
  approve,
  jump,
  prepare,
  produce,
  recipe,
  log,
} from "./app/agent.ts";
const lab = bakery();
lab.simMinute = 1080;
const initial = assess(lab);
assert(initial.ready && initial.count > 0);
const oldMenu = menu(lab);
assert(oldMenu.every((x) => !x.promo));
assert.throws(() => approve(lab, "discount", 90, initial.signature));
approve(lab, "discount", 15, initial.signature);
assert(!assess(lab).ready);
const offer = menu(lab).find((x) => x.promo);
assert(offer.price < oldMenu.find((x) => x.key === offer.key).price);
checkout(
  lab,
  { [offer.key]: 1 },
  newBill("QRIS", offer.price, ""),
  offer.price,
);
assert.equal(assess(lab).revenue, offer.price);
jump(lab, 1110);
const next = assess(lab);
assert(next.behind && next.ready);
approve(lab, "bundle", 20, next.signature);
assert.equal(lab.plans[1].closed, true);
assert(menu(lab).some((x) => x.bundle));
jump(lab, 1260);
assert(!menu(lab).some((x) => x.promo));
assert(!assess(lab).ready);
const k = bakery();
k.batch = prepare(k, assess(k).forecasts, 1500000, 60);
assert(k.batch.lines.reduce((n, l) => n + l.n, 0) <= 60);
k.pantry = [0, 0, 0, 0];
assert.throws(() => produce(k));
k.pantry = [...k.batch.needed];
produce(k);
assert(k.pantry.every((x) => x === 0));
assert.throws(() => produce(k));
console.log("Agent OK");
const capshop = bakery();
capshop.simMinute = 1080;
capshop.discount = 8;
capshop.margin = 35;
capshop.products[0].exp = date();
const ca = assess(capshop);
assert(!ca.risk.some((r) => r.p.id === capshop.products[0].id));
assert(
  ca.choices.every((c) =>
    c.lines.every(
      (l) => l.off <= 8 && (l.price - l.cost) * 100 >= l.price * 35,
    ),
  ),
);
capshop.rejected = ca.signature;
assert(!assess(capshop).ready);
jump(capshop, 1110);
assert(assess(capshop).ready);
console.log("Policy OK");
import { laboratory, kitchen, setMode, automatic } from "./app/lab.ts";
const baseShop = laboratory(0),
  baseReport = assess(baseShop);
const rainReport = assess(laboratory(1)),
  surge = assess(laboratory(2));
const demand = (a) => a.forecasts.reduce((t, f) => t + f.left, 0);
assert.equal(demand(rainReport), Math.round(demand(baseReport) * 0.6));
assert.equal(demand(surge), Math.round(demand(baseReport) * 1.5));
assert(rainReport.count >= baseReport.count);
const butter = laboratory(3);
assert(kitchen(butter, assess(butter)).needs[1].gap > 0);
assert.equal(assess(laboratory(4)).count, baseReport.count + 24);
const stalled = laboratory(5);
assert.equal(assess(stalled).preferred, "bundle");
assert(assess(stalled).behind);
approve(stalled, "bundle", 23, assess(stalled).signature);
const packItem = menu(stalled).find((i) => i.bundle),
  stockOf = (s) => s.products.reduce((t, p) => t + p.qty, 0),
  was = stockOf(stalled);
checkout(
  stalled,
  { [packItem.key]: 1 },
  newBill("Tunai", packItem.price, ""),
  packItem.price,
);
assert.equal(stockOf(stalled), was - 2);
assert.equal(assess(stalled).revenue, packItem.price);
assert.equal(assess(stalled).sold, 2);
setMode(baseShop, "Observer");
assert.throws(() => approve(baseShop, "discount", 10, baseReport.signature));
assert(!assess(baseShop).current);
setMode(baseShop, "Autopilot");
assert(assess(baseShop).current.lines.every((l) => l.off <= 10));
jump(baseShop, 1110);
automatic(baseShop);
assert.equal(assess(baseShop).runs.length, 1);
assert.throws(() => setMode(bakery(), "Autopilot"));
console.log("Hub OK · 6 scenarios and promo controls · bundle", packItem.price);

import { workflow } from "./app/workflow.ts";
const summaryOf = (s) => {
  const a = assess(s);
  return workflow(s, a, kitchen(s, a));
};
const demoRun = laboratory(0);
assert.equal(summaryOf(demoRun).focus.action, "offer");
assert.equal(summaryOf(demoRun).steps[3].state, "review");
demoRun.rejected = assess(demoRun).signature;
assert.equal(summaryOf(demoRun).focus.action, "reopen");
delete demoRun.rejected;
approve(demoRun, "discount", 15, assess(demoRun).signature);
assert.equal(summaryOf(demoRun).focus.action, "register");
jump(demoRun, 1109);
assert.equal(summaryOf(demoRun).steps[4].state, "watch");
jump(demoRun, 1110);
assert.equal(summaryOf(demoRun).steps[4].state, "review");
assert.equal(summaryOf(demoRun).focus.action, "offer");
assert(assess(demoRun).threshold > 0);
approve(demoRun, "bundle", 23, assess(demoRun).signature);
assert.equal(summaryOf(demoRun).steps[4].state, "watch");
assert.equal(summaryOf(demoRun).focus.action, "register");
jump(demoRun, 1260);
assert.equal(summaryOf(demoRun).focus.action, "results");
assert.equal(summaryOf(butter).focus.action, "kitchen");
assert.equal(summaryOf(stalled).sold, 2);
console.log("Workflow OK");
assert(
  demoRun.events.some((e) => e.message.includes("80% dari target sementara")),
);
const selling = laboratory(0);
approve(selling, "discount", 15, assess(selling).signature);
for (const product of menu(selling)
  .filter((i) => i.promo)
  .slice(0, 2)) {
  const total = product.left * product.price;
  checkout(
    selling,
    { [product.key]: product.left },
    newBill("Tunai", total, ""),
    total,
  );
}
jump(selling, 1110);
assert.equal(assess(selling).behind, false);
assert.equal(summaryOf(selling).steps[4].state, "done");
assert.equal(summaryOf(selling).focus.action, "register");
console.log("Evaluation OK");
assert.deepEqual(
  summaryOf(butter).steps.map((t) => t.detail),
  [0, 1, 3, 4, 4],
);
assert(summaryOf(butter).steps[4].info.includes("Mentega"));

import {
  interpret,
  proposal,
  launch,
  evaluate,
  outcome,
  finish,
} from "./app/mission.ts";
{
  const s = laboratory(0),
    r = interpret(s, "Kurangi stok tersisa");
  r.auto = true;
  const before = s.plans.length,
    preview = proposal(s, r);
  assert.equal(s.plans.length, before);
  assert.throws(() => launch(s, r, []));
  launch(s, r, preview);
  assert.equal(s.plans[0].lines[0].off, 10);
  assert.throws(() => proposal(s, r));
  jump(s, 1110);
  evaluate(s);
  assert.equal(s.plans[0].bundle, true);
  assert(
    s.plans[0].lines.every(
      (l) => l.off <= r.cap && l.price * (100 - r.margin) >= 100 * l.cost,
    ),
  );
  const b = menu(s).find((x) => x.bundle);
  assert.equal(b.price, 57800);
  checkout(s, { [b.key]: 1 }, newBill("Tunai", b.price, ""), b.price);
  evaluate(s);
  const x = outcome(s, s.mission);
  assert.deepEqual(
    [x.sold, x.target, x.revenue, x.profit],
    [2, 16, 57800, 19800],
  );
  jump(s, 1260);
  evaluate(s);
  assert(s.mission.result);
  assert(!active(s.plans[0]));
  assert.equal(
    menu(s).some((x) => x.bundle),
    false,
  );
}
{
  const s = laboratory(0),
    r = interpret(
      s,
      "Habiskan croissant sebelum jam 9 malam diskon maksimal 15% margin 20%",
    );
  assert(r.ids.length);
  assert.equal(r.cap, 15);
  assert.equal(r.margin, 20);
  assert.equal(r.stop, 1260);
  assert.throws(() => interpret(s, "Jual croissant tanpa diskon"));
  assert.throws(() => interpret(s, "Jual produk tak dikenal"));
  assert.equal(interpret(s, "Rencanakan produksi").goal, "bake");
  assert.equal(interpret(s, "Susun daftar belanja").goal, "buy");
  launch(s, r, proposal(s, r));
  const id = s.plans[0].id;
  jump(s, 1110);
  evaluate(s);
  assert.equal(s.plans[0].id, id);
  finish(s, "Dihentikan pemilik.");
  assert(!active(s.plans[0]));
}
console.log("Misi Rona OK");

import { decide, simulateSale } from "./app/mission.ts";
{
  const s = laboratory(0),
    r = interpret(s, "Kurangi stok tersisa");
  launch(s, r, proposal(s, r));
  const old = s.plans[0];
  jump(s, 1110);
  evaluate(s);
  const pending = s.mission.pending;
  assert(pending?.bundle);
  assert.equal(s.plans[0].id, old.id);
  assert.throws(() => simulateSale(s));
  decide(s, pending, false);
  assert.equal(active(old), true);
  assert.throws(() => decide(s, pending, true));
  jump(s, 1140);
  evaluate(s);
  const next = s.mission.pending;
  assert.throws(() => decide(s, pending, true));
  decide(s, next, true);
  assert(!active(old));
  assert(s.plans[0].bundle);
  const before = s.products.map((p) => p.qty);
  simulateSale(s);
  evaluate(s);
  assert.equal(s.products.filter((p, i) => before[i] === p.qty + 1).length, 2);
  assert.equal(s.mission.demoReceipt.stock.length, 2);
  assert.equal(outcome(s, s.mission).profit, 19800);
  assert.throws(() => simulateSale({ ...s, simMinute: undefined }));
  jump(s, 1260);
  evaluate(s);
  assert(!s.mission.pending);
  assert(!active(s.plans[0]));
}
{
  const s = laboratory(0),
    r = interpret(s, "Kurangi stok tersisa");
  launch(s, r, proposal(s, r));
  jump(s, 1110);
  evaluate(s);
  const pending = s.mission.pending;
  const x = menu(s).find((x) => x.promo === pending.plan);
  checkout(s, { [x.key]: 1 }, newBill("Tunai", x.price, ""), x.price);
  evaluate(s);
  assert(!s.mission.pending);
  assert.throws(() => decide(s, pending, true));
}
console.log(
  "Rona AI · popup, decline, approve, stale proposal, demo sale, inventory and reporting OK",
);

import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { callTool, ownerDecision, runLoop } from "./app/rona.ts";
import { heartbeat, pulse } from "./app/clock.ts";
{
  const realNow = Date.now;
  const startTime = Date.parse("2026-12-28T18:00:00+07:00");
  Date.now = () => startTime;
  const db = new DatabaseSync(":memory:");
  for (const f of ["0000_funny_martin_li", "0001_marvelous_korvac"])
    db.exec(
      readFileSync(new URL("./drizzle/" + f + ".sql", import.meta.url), "utf8"),
    );
  const D1 = {
    prepare(sql) {
      const prepared = db.prepare(sql);
      let args = [];
      return {
        bind(...a) {
          args = a;
          return this;
        },
        first() {
          return prepared.get(...args);
        },
        run() {
          return { meta: prepared.run(...args) };
        },
        all() {
          return { results: prepared.all(...args) };
        },
      };
    },
  };
  const task = (auto, background) => {
    const s = laboratory(0);
    delete s.simMinute;
    const request = callTool(s, "read_command", "Kurangi stok tersisa");
    request.auto = auto;
    const preview = callTool(s, "quote_offer", request);
    const n = s.plans.length;
    assert.throws(() =>
      ownerDecision(s, {
        name: "activate_offer",
        request,
        preview: [],
        background,
      }),
    );
    assert.equal(s.plans.length, n);
    ownerDecision(s, { name: "activate_offer", request, preview, background });
    assert.equal(s.mission.calls.at(-1).tool, "verify_register");
    return s;
  };
  const one = task(false, true),
    two = task(true, true),
    three = task(true, false),
    sim = laboratory(0);
  const r = interpret(sim, "Kurangi stok tersisa");
  ownerDecision(sim, {
    name: "activate_offer",
    request: r,
    preview: proposal(sim, r),
    background: true,
  });
  assert.equal(sim.mission.background, false);
  assert.throws(() => callTool(one, "activate_offer", {}));
  assert.throws(() => callTool(one, "constructor", null));
  const kitchenShop = laboratory(0),
    planKitchen = callTool(kitchenShop, "plan_production");
  ownerDecision(kitchenShop, {
    name: "save_production",
    batch: planKitchen.batch,
  });
  assert(kitchenShop.batch);
  assert(callTool(kitchenShop, "list_supplies").length);
  db.prepare("INSERT INTO workspaces VALUES (?,?,1)").run(
    "demo",
    JSON.stringify([one, two, three, sim]),
  );
  const saved = () =>
    JSON.parse(db.prepare("SELECT data FROM workspaces").get().data);
  const ticket = () => db.prepare("SELECT ticket FROM rona_clock").get().ticket;
  assert.equal(await heartbeat(D1), 0);
  assert.equal(await pulse(D1, "no"), null);
  const firstTicket = ticket();
  assert.equal((await pulse(D1, firstTicket)).processed, 0);
  assert.equal(await pulse(D1, firstTicket), null);
  Date.now = () => startTime + 1800000;
  const result = await pulse(D1, ticket());
  assert.equal(result.failures, 0);
  assert.equal(result.processed, 1);
  let [manual, automatic, off, demo] = saved();
  assert(manual.mission.pending?.bundle);
  assert(!manual.plans[0].bundle);
  assert(automatic.plans[0].bundle);
  assert.equal(automatic.mission.calls.at(-1).via, "server");
  assert.equal(three.plans.length, off.plans.length);
  assert.deepEqual(demo, JSON.parse(JSON.stringify(sim)));
  assert.equal((await pulse(D1, ticket())).processed, 0);
  ownerDecision(manual, {
    name: "review_offer",
    offer: manual.mission.pending,
    accept: true,
  });
  assert(manual.plans[0].bundle);
  assert.equal(runLoop(manual), false);
  Date.now = () => startTime + 3 * 3600000;
  assert.equal((await pulse(D1, ticket())).processed, 1);
  assert(saved()[0].mission.result);
  assert(!saved()[0].mission.pending);
  assert(!saved()[2].mission.result);
  assert.equal(saved()[1].mission.calls.at(-1).tool, "report");
  Date.now = realNow;
  db.close();
  console.log(
    "Server OK: tools, permission, opt-out, simulation isolation, duplicate wake, approval, automatic adjustment, closing",
  );
}

import { demoCase, receiveDemo } from "./app/cases.ts";
import * as demoAgent from "./app/rona.ts";
for (let i = 0; i < 11; i++) {
  const { s, command } = demoCase(i);
  assert.equal(s.scenario, i);
  if (i === 6)
    assert.equal(
      s.products.find((p) => p.name === "Cinnamon Roll").qty -
        demoCase(0).s.products.find((p) => p.name === "Cinnamon Roll").qty,
      18,
    );
  if (i === 10) assert.equal(command.stop, 1140);
  if (i === 8)
    assert.deepEqual(
      demoAgent.callTool(s, "plan_production").short.map((n) => n.name),
      ["Tepung", "Gula"],
    );
  assert.equal(s.simMinute, i === 5 ? 1110 : 1080);
  if (i === 5) {
    assert.ok(demoAgent.runLoop(s));
    assert.ok(s.mission.pending.bundle);
    for (const accept of [false, true]) {
      const copy = structuredClone(s);
      demoAgent.ownerDecision(copy, {
        name: "review_offer",
        offer: s.mission.pending,
        accept,
      });
      assert.equal(
        !!copy.plans.find((p) => p.id === copy.mission.plans[0]).bundle,
        accept,
      );
    }
  } else if ([3, 8].includes(i)) {
    assert.equal(receiveDemo(s).length, 2);
    assert.ok(
      demoAgent.callTool(s, "list_supplies", undefined).every((n) => !n.gap),
    );
    assert.throws(() => receiveDemo({ ...s, simMinute: undefined }));
  } else if ([2, 7, 9].includes(i)) {
    const k = demoAgent.callTool(s, "plan_production", undefined);
    demoAgent.ownerDecision(s, { name: "save_production", batch: k.batch });
    assert.deepEqual(s.batch.lines, k.batch.lines);
    if (i === 7) assert.equal(k.qty, 30);
    if (i === 9) {
      assert.deepEqual(s.batch.lines, [
        { id: s.products.find((p) => p.name === "Roti Keju").id, n: 40 },
      ]);
      assert.deepEqual(s.batch.needed, [4000, 320, 240, 80]);
      assert.equal(k.short.length, 0);
    }
  } else {
    const preview = demoAgent.callTool(s, "quote_offer", command);
    assert.ok(preview.length);
    if ([4, 6].includes(i))
      assert.deepEqual(
        preview.map((l) => l.id),
        command.ids,
      );
    assert.ok(!s.mission);
    demoAgent.ownerDecision(s, {
      name: "activate_offer",
      request: command,
      preview,
      background: false,
    });
    assert.ok(s.mission && !s.mission.background);
  }
}
console.log("11 demo cases OK");
