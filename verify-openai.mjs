import assert from "node:assert/strict";
import { demoCase } from "./app/cases.ts";
import { inputSchema, think, blankMeter } from "./app/api/rona/brain.ts";
import { brief, checkedPlan, historyFor } from "./app/brief.ts";
import { callTool, ownerDecision } from "./app/rona.ts";
import { build } from "esbuild";
import { DatabaseSync } from "node:sqlite";
const draft = {
  goal: "sale",
  products: [0],
  initial: 13,
  cap: 99,
  margin: 0,
  stop: 1439,
  reason: "Usulan GPT-5.4 mini.",
};
function mock(tool, plan = draft) {
  let i = 0;
  return async (url, opt) => {
    assert.equal(url, "https://api.relayrouter.ai/v1/responses");
    const body = JSON.parse(opt.body);
    assert.equal(body.model, "gpt-5.4-mini");
    assert.equal(opt.redirect, "manual");
    assert.equal(body.store, false);
    assert.equal(body.parallel_tool_calls, false);
    assert.ok(body.tools.every((t) => t.strict));
    if (i === 1) {
      assert.equal(body.input.at(-1).type, "function_call_output");
      assert.equal(body.input.at(-1).call_id, "tool0");
      assert.equal(body.tools[0].name, "propose_action");
    }
    const c = {
      type: "function_call",
      name: i ? "propose_action" : tool,
      call_id: "tool" + i,
      arguments: JSON.stringify(i ? plan : {}),
    };
    i++;
    return Response.json({
      status: "completed",
      model: "gpt-5.4-mini-2026-03-17",
      usage: {
        input_tokens: 120,
        output_tokens: 30,
        input_tokens_details: { cached_tokens: 20 },
      },
      output: [c],
    });
  };
}
for (let i = 0; i < 11; i++) {
  const { s, command } = demoCase(i),
    before = structuredClone(s);
  const goal = i === 5 ? "review" : command.goal;
  const tool = {
    sale: "inspect_stock",
    review: "evaluate_offer",
    bake: "plan_production",
    buy: "list_supplies",
  }[goal];
  const { data, ids } = brief(s, command.text);
  assert.ok(!JSON.stringify(data).includes("customer"));
  const safe = inputSchema.parse(data);
  const usage = blankMeter();
  const advice = await think(
    safe,
    "test",
    usage,
    mock(tool, {
      ...draft,
      products: command.ids.length
        ? command.ids.map((id) => ids.indexOf(id))
        : [data.stock.find((x) => x.risk > 0).i],
      goal,
      ...(goal === "review" ? { strategy: "bundle" } : {}),
    }),
  );
  assert.equal(advice.reason, "Usulan Rona.");
  assert.deepEqual(usage, { input: 240, output: 60, cached: 40, calls: 2 });
  assert.deepEqual(s, before);
  if (i !== 5) {
    const plan = checkedPlan(s, command.text, ids, advice, command);
    assert.equal(plan.auto, false);
    assert.equal(plan.cap, command.cap);
    assert.equal(plan.margin, s.margin);
    assert.equal(plan.stop, command.stop);
    if (goal === "sale") {
      const preview = callTool(s, "quote_offer", plan);
      assert.ok(
        preview.every(
          (l) => l.off <= 13 && l.price >= l.cost / (1 - s.margin / 100),
        ),
      );
      assert.ok(!s.mission);
      ownerDecision(s, {
        name: "activate_offer",
        request: plan,
        preview,
        background: false,
      });
      ownerDecision(s, { name: "stop_offer" });
      assert.equal(historyFor(s)[0].sold, 0);
    }
  }
}
const s = demoCase(0).s,
  { data, ids } = brief(s, "Kurangi stok tersisa");
await assert.rejects(think(data, "test", blankMeter(), mock("activate_offer")));
await assert.rejects(
  think(
    data,
    "test",
    blankMeter(),
    mock("inspect_stock", { ...draft, auto: true }),
  ),
);
await assert.rejects(think(data, "test", blankMeter(), mock("list_supplies")));
await assert.rejects(
  think(
    data,
    "test",
    blankMeter(),
    mock("inspect_stock", { ...draft, products: [22] }),
  ),
);
await assert.rejects(
  think(
    data,
    "test",
    blankMeter(),
    async () => new Response("", { status: 401 }),
  ),
  /key/,
);
assert.throws(() => checkedPlan(s, "jangan diskon", ids, draft));
assert.equal(
  checkedPlan(s, "Kurangi stok tersisa diskon maksimal 5%", ids, draft)
    .initialDiscount,
  5,
);
console.log(
  "Model fixtures verified · 11 cases, 2 turns, no automatic approval, no tool injection, guarded prices, memory",
);
const sqlite = new DatabaseSync(":memory:");
const db = {
  async batch(stmts) {
    for (const stmt of stmts) await stmt.run();
  },
  prepare(sql) {
    const stmt = sqlite.prepare(sql);
    let args = [];
    return {
      bind(...a) {
        args = a;
        return this;
      },
      async first() {
        return stmt.get(...args);
      },
      async run() {
        return { meta: stmt.run(...args) };
      },
    };
  },
};
const result = await build({
  entryPoints: ["app/api/rona/route.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
  plugins: [
    {
      name: "test",
      setup(b) {
        b.onResolve(
          { filter: /^(cloudflare:workers|\.\.\/\.\.\/chatgpt-auth)$/ },
          (args) => ({ path: args.path, namespace: "test" }),
        );
        b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
          contents:
            "export const env=globalThis.testEnv;export const getChatGPTUser=async()=>globalThis.testUser",
        }));
      },
    },
  ],
});
globalThis.testEnv = { DB: db };
const api = await import(
  "data:text/javascript;base64," +
    Buffer.from(result.outputFiles[0].contents).toString("base64")
);
const post = (origin = "https://example.test") =>
  api.POST(
    new Request("https://example.test/api/rona", {
      method: "POST",
      body: JSON.stringify(data),
      headers: { "content-type": "application/json", origin },
    }),
  );
assert.equal((await post()).status, 403);
globalThis.testUser = { userId: "u" };
globalThis.testEnv.OPENAI_API_KEY = "unrelated";
assert.equal((await api.GET()).status, 200);
assert.equal((await (await api.GET()).json()).ready, false);
assert.equal((await post()).status, 403);
delete globalThis.testEnv.OPENAI_API_KEY;
globalThis.testUser = null;
globalThis.testEnv.RELAYROUTER_API_KEY = "test";
assert.equal((await post()).status, 403);
globalThis.testUser = { userId: "u" };
globalThis.testEnv.RONA_OPERATOR_ID = "other";
assert.equal((await post()).status, 403);
delete globalThis.testEnv.RONA_OPERATOR_ID;
assert.equal((await post("https://other.test")).status, 403);
const orig = globalThis.fetch;
for (const userId of ["u", "v", "w"]) {
  globalThis.testUser = { userId };
  for (let n = 0; n < 10; n++) {
    globalThis.fetch = mock("inspect_stock");
    const r = await post();
    assert.equal(r.status, 200);
  }
  const status = await (await api.GET()).json();
  assert.equal(status.usage.sent, 2400);
  assert.equal(status.usage.received, 600);
  assert.equal((await post()).status, 429);
}
globalThis.testEnv.RONA_UNLIMITED="1";
assert.equal((await post()).status,429);
const localReq=()=>new Request("http://localhost:3000/api/rona",{method:"POST",headers:{origin:"http://localhost:3000","content-type":"application/json"},body:JSON.stringify(data)});
assert.equal((await (await api.GET(localReq())).json()).unlimited,true);
globalThis.fetch=mock("inspect_stock");
assert.equal((await api.POST(localReq())).status,200);
assert.equal((await (await api.GET(localReq())).json()).usage.runs,11);
delete globalThis.testEnv.RONA_UNLIMITED;
assert.equal((await api.POST(localReq())).status,429);
globalThis.testUser = { userId: "new" };
assert.equal((await post()).status, 429);
globalThis.fetch = orig;
console.log(
  "Route checks OK · auth, key, origin, operator, token totals, per-account and global quota",
);

import { streamRun, prepareDemo, applyDemo, transact } from "./app/stage.ts";
import { outcome } from "./app/mission.ts";
sqlite.exec("DELETE FROM rona_meter;DELETE FROM rona_quota_v2");
const client = async (_, opt) =>
  api.POST(
    new Request("https://example.test/api/rona", {
      ...opt,
      headers: { ...opt.headers, origin: "https://example.test" },
    }),
  );
try {
  let reviews = 0;
  for (const i of [0, 1, 2, 3, 4, 5, 5, 6, 7, 8, 9, 10]) {
    if (i === 6) globalThis.testUser = { userId: "more" };
    const scene = demoCase(i),
      original = structuredClone(scene.s),
      goal = i === 5 ? "review" : scene.command.goal;
    const { data: payload, ids: index } = brief(scene.s, scene.task);
    if (scene.command.ids.length)
      payload.stock = payload.stock.filter((x) =>
        scene.command.ids.includes(index[x.i]),
      );
    payload.command = [scene.task, scene.headline, scene.impact]
      .join(". ")
      .slice(0, 220);
    const tool = {
      sale: "inspect_stock",
      buy: "list_supplies",
      bake: "plan_production",
      review: "evaluate_offer",
    }[goal];
    const strategy = i === 5 && reviews++ > 0 ? "keep" : "bundle";
    globalThis.fetch = mock(tool, {
      ...draft,
      products:
        goal === "sale" ? [payload.stock.find((x) => x.risk > 0).i] : [],
      goal,
      ...(goal === "review" ? { strategy } : {}),
    });
    let events = [];
    const advice = await streamRun(
      payload,
      new AbortController().signal,
      (e) => events.push(e),
      client,
    );
    assert.deepEqual(
      events.map((e) => e.event),
      ["request", "tool", "proposal"],
    );
    assert.equal(events[1].tool, tool);
    assert.equal(events[1].meter.calls, 1);
    assert.equal(events[2].meter.calls, 2);
    const p = prepareDemo(scene, advice);
    assert.deepEqual(scene.s, original);
    const after = applyDemo(p);
    assert.deepEqual(scene.s, original);
    if (goal === "buy")
      assert.equal(callTool(after, "plan_production").short.length, 0);
    else if (goal === "bake") assert.ok(after.batch);
    else {
      const end = transact(after);
      const x = outcome(end, end.mission);
      assert.ok(
        x.revenue > 0 &&
          x.profit > 0 &&
          x.sold > 0 &&
          end.mission.demoReceipt.stock.length,
      );
      assert.equal(x.sold, i === 5 && strategy === "bundle" ? 2 : 1);
    }
  }
  globalThis.fetch = async () => new Response("", { status: 401 });
  await assert.rejects(
    streamRun(data, new AbortController().signal, () => {}, client),
    /ditolak/,
  );
  globalThis.fetch = mock("inspect_stock", { ...draft, products: [] });
  await assert.rejects(
    streamRun(data, new AbortController().signal, () => {}, client),
    /tidak lolos/,
  );
  console.log(
    "Streaming OK · 11 kasus, bundle/keep, stok, margin, 401 dan penolakan tanpa fallback",
  );
} finally {
  globalThis.fetch = orig;
}

await assert.rejects(
  think(data, "test", blankMeter(), async () =>
    Response.json({ model: "unexpected" }),
  ),
  /model/,
);

sqlite.exec("DELETE FROM rona_quota_v2;DELETE FROM rona_meter");
const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
sqlite
  .prepare(
    "INSERT INTO rona_meter(day,owner,runs,calls) VALUES(?,?,10,0),(?,?,10,20)",
  )
  .run(day, "zero", day, "paid");
globalThis.testUser = { userId: "paid" };
assert.equal((await post()).status, 429);
globalThis.testUser = { userId: "zero" };
const stats = async () => (await (await api.GET()).json()).usage;
assert.equal((await stats()).runs, 0);
try {
  let attempts = 0;
  globalThis.fetch = async () => {
    attempts++;
    return new Response("", { status: 401 });
  };
  for (let i = 0; i < 11; i++) assert.equal((await post()).status, 502);
  assert.equal(attempts, 11);
  assert.equal((await stats()).runs, 0);
  globalThis.fetch = async () => {
    throw Error("private");
  };
  await assert.rejects(
    streamRun(data, new AbortController().signal, () => {}, client),
    /jaringan/,
  );
  assert.equal((await stats()).runs, 0);
  let counter = 0;
  globalThis.fetch = async (url, opts) => {
    counter++;
    if (url.endsWith("/responses")) return new Response("", { status: 404 });
    const body = JSON.parse(opts.body);
    assert.ok(url.endsWith("/chat/completions"));
    const tool = counter === 2 ? "inspect_stock" : "propose_action";
    if (counter === 3) assert.equal(body.messages.at(-1).role, "tool");
    return Response.json({
      model: "gpt-5.4-mini",
      choices: [
        {
          finish_reason: "tool_calls",
          message: {
            tool_calls: [
              {
                id: "call_a",
                function: {
                  name: tool,
                  arguments: JSON.stringify(counter === 2 ? {} : draft),
                },
              },
            ],
          },
        },
      ],
      usage: { prompt_tokens: 32, completion_tokens: 12 },
    });
  };
  const plan = await streamRun(
    data,
    new AbortController().signal,
    () => {},
    client,
  );
  assert.equal(plan.goal, "sale");
  assert.equal(counter, 3);
  assert.equal((await stats()).runs, 1);
  assert.equal((await stats()).calls, 2);
  let n = 0;
  const good = mock("inspect_stock");
  globalThis.fetch = async (...args) =>
    ++n === 1 ? good(...args) : new Response("", { status: 429 });
  await assert.rejects(
    streamRun(data, new AbortController().signal, () => {}, client),
    /429/,
  );
  assert.equal((await stats()).runs, 1);
  assert.equal((await stats()).calls, 3);
  console.log(
    "Recovered 10/10 zero responses, preserved paid quota, failed requests released, Chat tools and partial usage verified",
  );
} finally {
  globalThis.fetch = orig;
}
let redirects = 0;
await assert.rejects(
  think(data, "test", blankMeter(), async (url, options) => {
    assert.equal(options.redirect, "manual");
    redirects++;
    return new Response(null, {
      status: 302,
      headers: { location: "https://example.invalid/" },
    });
  }),
  /endpoint/,
);
assert.equal(redirects, 1);
