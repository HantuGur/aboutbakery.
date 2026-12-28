import assert from "node:assert/strict";
import { bakery, date, newBill, checkout, rp } from "./app/core.ts";
import {
  totals,
  recordExpense,
  inInventory,
  stockLimit,
} from "./app/retail.ts";
import { answer, isTask } from "./app/questions.ts";
const s = bakery(),
  ctx = { online: true, llm: true, offers: 0, guest: false };
for (const [q, predicate] of [
  [
    "cari semua roti yang stocknya dibawah 15",
    (p) => p.cat === "Roti" && p.qty < 15,
  ],
  ["stock di bawah 15", (p) => p.qty < 15],
  ["stok < 15", (p) => p.qty < 15],
  ["stok maksimal 15", (p) => p.qty <= 15],
  ["stok kurang dari 15", (p) => p.qty < 15],
  ["stok di atas 15", (p) => p.qty > 15],
  ["stok minimal 15", (p) => p.qty >= 15],
  ["stok < 0", () => false],
  ["stok roti tawar susu di bawah 15", () => false],
]) {
  assert.equal(isTask(q), false);
  const reply = answer(s, q, ctx);
  assert.ok(reply.inventory, q);
  assert.equal(reply.page, 1);
  const list = s.products.filter((p) => inInventory(p, reply.inventory));
  assert.deepEqual(list, s.products.filter(predicate), q);
  assert.deepEqual(
    reply.details,
    list
      .sort((a, b) => a.qty - b.qty)
      .map((p) => p.name + " · " + p.qty + " unit"),
  );
}
assert.equal(stockLimit("stok di bawah 15 hari"), undefined);
const old = totals(s, 30);
assert.equal(old.net, old.gross);
const cost = { day: date(-7), id: "1", name: "Sewa", amount: 200000 };
recordExpense(s, cost);
assert.equal(totals(s, 7).cost, 0);
assert.equal(totals(s, 30).net, old.gross - 200000);
recordExpense(s, { ...cost, amount: 300000 });
assert.equal(totals(s, 30).cost, 300000);
assert(
  answer(s, "laba bersih 30 hari terakhir", ctx).body.includes(
    rp(old.gross - 300000),
  ),
);
assert.throws(() => recordExpense(s, { ...cost, day: date(1) }));
assert.throws(() => recordExpense(s, { ...cost, amount: -100 }));
const p = s.products.find((x) => x.name === "Cinnamon Roll");
const qty = p.qty;
for (const method of ["Tunai", "QRIS"]) {
  const b = { ...newBill(method, p.price, ""), qrDemo: method === "QRIS" };
  checkout(s, { [p.id]: 1 }, b, p.price);
  assert.equal(s.sales[0].bill.method, method);
  assert.equal(s.sales[0].bill.qrDemo, method === "QRIS");
  assert.throws(() => checkout(s, { [p.id]: 1 }, b, p.price));
}
assert.equal(p.qty, qty - 2);
assert.equal(totals(s, 30).net, old.gross - 300000 + 2 * (p.price - p.cost));
console.log(
  "Retail OK · inventory, thresholds, expense dates and edits, net profit, cash and demo QRIS",
);
