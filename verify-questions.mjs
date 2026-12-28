import assert from "node:assert/strict";
import { answer, isTask, taskText } from "./app/questions.ts";
import { demoCase } from "./app/cases.ts";
import { resolveQuestion, blankMeter } from "./app/api/rona/brain.ts";
import { callTool } from "./app/rona.ts";
import { sum, rp, date } from "./app/core.ts";
const { s } = demoCase(0),
  before = structuredClone(s),
  ctx = { guest: false, online: false, llm: false, offers: 0 };
let prev;
const ask = (q) => {
  assert.equal(isTask(q), false, q);
  return (prev = answer(s, q, ctx, prev));
};
assert.equal(ask("stok croissant").suggest.length, 2);
assert.match(ask("Stok Butter Croissant?").body, /18 unit/);
assert.match(ask("Harga jual").body, /22.000/);
assert.match(ask("Kapan kedaluwarsa?").body, /Kedaluwarsa/);
assert.match(ask("Terjual kemarin?").title, /Butter Croissant/);
assert.equal(ask("Cara pakai kasir?").page, 7);
assert.ok(!ask("Harga jual").product);
ask("omset hari ini");
assert.ok(
  ask("kemaren?").body.includes(
    rp(
      sum(
        s.sales.filter((l) => l.date === date(-1)),
        (l) => l.qty * l.price,
      ),
    ),
  ),
);
assert.match(ask("7 hari terakhir").title, /7 hari/);
for (const [q, re] of [
  ["berapa total stok", /197 unit/],
  ["berapa stok donat coklat", /17 unit/],
  ["apa yang harus gw lakuin", /64/],
  ["apakah stok berkurang otomatis", /Konfirmasi|dikonfirmasi/],
  ["produk apa yang paling laku kemarin", /Terlaris/],
  ["stok hampir habis", /paling sedikit/],
  ["bahan apa yang kurang", /Mentega/],
  ["gimana cara tambah produk", /Tambah produk/],
  ["gimana cara buat promo?", /Kurangi stok/],
  ["apa fitur yang tersedia?", /AboutBakery/],
  ["laba bersih", /belum dicatat/],
  ["gimana cara cek laporan", /Laporan/],
  ["Apa itu Rona?", /AboutBakery/],
  ["Apa itu AboutBakery?", /AboutBakery/],
  ["promo apa yang aktif?", /Belum ada/],
  ["berapa harga butter croissant", /22.000/],
  ["berapa stok ayam", /Cari produk/],
  ["siapa presiden indonesia", /Tanya Rona/],
]) {
  const a = ask(q);
  assert.match(a.title + " " + a.body, re, q);
}
for (const q of [
  "Buatkan promo",
  "Kurangi stok tersisa",
  "Rencanakan produksi",
  "Susun daftar belanja",
  "Habiskan croissant sebelum jam 9 malam",
]) {
  assert.ok(isTask(q));
  assert.ok(callTool(s, "read_command", taskText(q)));
}
assert.deepEqual(s, before);
const meter = blankMeter();
const fake = (name) => async (url, req) => {
  assert.equal(url, "https://api.relayrouter.ai/v1/responses");
  assert.equal(req.headers.authorization, "Bearer test");
  assert.equal(req.redirect, "manual");
  assert.equal(JSON.parse(req.body).model, "gpt-5.4-mini");
  assert.deepEqual(
    JSON.parse(req.body).tools.map((t) => t.name),
    ["lookup_site"],
  );
  return Response.json({
    status: "completed",
    usage: { input_tokens: 120, output_tokens: 10 },
    output: [
      {
        type: "function_call",
        name,
        arguments: JSON.stringify({ lookup: "Omzet kemarin" }),
      },
    ],
  });
};
assert.equal(
  (await resolveQuestion("sample", "test", meter, fake("lookup_site"))).lookup,
  "Omzet kemarin",
);
assert.equal(meter.calls, 1);
await assert.rejects(
  resolveQuestion("sample", "test", meter, fake("activate_offer")),
);
console.log(
  "Rona questions OK · product, period, guide, action separation, off-topic, read-only model",
);
