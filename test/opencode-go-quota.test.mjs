import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { goResumeEnabled, installGoQuota } from "../src/pi-extensions/opencode-go-quota.mjs";

function fixture(enabled = true) {
  const handlers = {};
  const sent = [], notices = [];
  const ctx = {
    model: { provider: "opencode-go", id: "go-model" },
    ui: { notify: text => notices.push(text) },
    sessionManager: { getSessionId: () => "one" },
    isIdle: () => true, hasPendingMessages: () => false,
  };
  let now = Date.parse("2026-12-24T11:00:00Z");
  const w = { windowSeconds: 18000, usedPercent: 90, resetAt: now / 1000 + 300, rateLimited: false };
  const usage = { windows: [w] };
  let timer, reads = 0;
  installGoQuota({
    on: (name, fn) => { handlers[name] = fn; },
    registerCommand: (name, cmd) => { handlers[name] = cmd.handler; },
    sendMessage: (msg, opts) => sent.push({msg, opts}),
  }, {
    enabled,
    read: async () => { reads++; return usage; },
    now: () => now,
    schedule: (fn, delay) => (timer = {fn, delay}),
    cancel: () => { timer = undefined; },
  });
  const emit = (name, data = {}) => handlers[name](data, ctx);
  const error = async (errorMessage = "429 Too Many Requests", aborted = false) => {
    emit("agent_end", { messages: [{ role:"assistant", stopReason:"error",
      provider:"opencode-go", model:"go-model", errorMessage }] });
    await emit("agent_settled", {aborted});
  };
  const tick = async () => {
    const next = timer;
    timer = undefined;
    if (!next) return;
    now += next.delay;
    await next.fn();
  };
  return { ctx, w, usage, sent, notices, emit, error, tick, advance: ms => { now += ms; },
    get reads() { return reads; }, get timer() { return timer; } };
}

test("warn on an active request once per Go window, without forcing a turn", async () => {
  const f = fixture();
  const context = () => f.emit("context", { messages: [] });
  f.ctx.model.provider = "opencode";
  assert.equal(await context(), undefined);
  assert.equal(f.reads, 0);
  f.ctx.model.provider = "opencode-go";
  f.w.usedPercent = 89;
  assert.equal(await context(), undefined);
  f.w.usedPercent = 90;
  f.advance(60_000);
  const msg = (await context()).messages[0];
  assert.match(msg.content, /10%.*\d\d:\d\d.*checkpoint.*board.*Do not wait/);
  assert.equal(await context(), undefined);
  assert.equal(f.sent.length, 0);
  f.advance(241_000);
  f.w.resetAt += 18000;
  assert.ok(await context());
});

test("only resume after native retries settle, provider reset and grace period", async () => {
  const f = fixture();
  f.w.rateLimited = true;
  await f.error();
  assert.equal(f.timer.delay, 305000);
  assert.equal(f.sent.length, 0);
  await f.tick();
  assert.equal(f.timer.delay, 30000);
  f.w.rateLimited = false;
  await f.tick();
  assert.equal(f.sent.length, 1);
  assert.equal(f.sent[0].opts.triggerTurn, true);
  assert.match(f.sent[0].msg.content, /deadline.*claims.*live jobs/);
  assert.equal(f.timer, undefined);
});

test("no continuation for abort, generic errors, 429 without exhaustion, longer limits or successful retry", async () => {
  const f = fixture();
  await f.error();
  assert.equal(f.timer, undefined);
  f.w.rateLimited = true;
  await f.error("429", true);
  await f.error("Bad credentials");
  assert.equal(f.timer, undefined);
  f.usage.windows.push({windowSeconds:604800,rateLimited:true});
  await f.error();
  assert.equal(f.timer, undefined);
  f.usage.windows.pop();
  f.emit("agent_end", {messages:[{role:"assistant",provider:"opencode-go",model:"go-model",stopReason:"error",errorMessage:"429"}]});
  f.emit("agent_end", {messages:[{role:"assistant",stopReason:"stop"}]});
  await f.emit("agent_settled", {aborted:false});
  assert.equal(f.timer, undefined);
});

test("new work, cancelled wake, changed model or closed session cannot revive stale work", async () => {
  for (const event of ["agent_start","session_shutdown","session_tree","model_select","go-resume","different-model","different-session"]) {
    const f = fixture();
    f.w.rateLimited = true;
    await f.error();
    const old = f.timer;
    if (event === "different-model") f.ctx.model.id = "new-model";
    else if (event === "different-session") f.ctx.sessionManager.getSessionId = () => "two";
    else f.emit(event, "off");
    f.w.rateLimited = false;
    f.advance(old.delay);
    await old.fn();
    assert.equal(f.sent.length, 0, event);
  }
});

test("blocked monthly quota, queued messages or unavailable usage never force a wake", async () => {
  for (const scenario of ["monthly", "busy", "unavailable"]) {
    const f = fixture();
    f.w.rateLimited = true;
    await f.error();
    f.w.rateLimited = false;
    if (scenario === "monthly") f.usage.windows.push({windowSeconds:2592000,rateLimited:true});
    if (scenario === "busy") f.ctx.hasPendingMessages = () => true;
    if (scenario === "unavailable") f.usage.windows.length = 0;
    for (let i=0; i<5; i++) await f.tick();
    assert.equal(f.timer, undefined);
    assert.equal(f.sent.length, 0);
  }
});

test("only explicit boolean true opts new tabs in", () => {
  const dir = mkdtempSync(join(tmpdir(), "pitty-quota-pref-"));
  const file = join(dir, "go-resume.json");
  try {
    assert.equal(goResumeEnabled(file), false);
    for (const raw of ["null", "{", "{}", '{"enabled":false}', '{"enabled":"true"}']) {
      writeFileSync(file, raw);
      assert.equal(goResumeEnabled(file), false);
    }
    writeFileSync(file, '{"enabled":true}');
    assert.equal(goResumeEnabled(file), true);
  } finally {
    rmSync(dir, {recursive:true, force:true});
  }
});

test("a fresh tab stays off until opted in and never queries usage while disabled", async () => {
  const f = fixture(false);
  f.emit("go-resume", "status");
  assert.match(f.notices.at(-1), /off$/);
  assert.equal(await f.emit("context", {messages:[]}), undefined);
  f.w.rateLimited = true;
  await f.error();
  assert.equal(f.reads, 0);
  assert.equal(f.timer, undefined);
  f.emit("go-resume", "on");
  await f.error();
  assert.ok(f.timer);
  f.emit("go-resume", "off");
  assert.equal(f.timer, undefined);
  await f.error();
  assert.equal(f.reads, 1);
});
