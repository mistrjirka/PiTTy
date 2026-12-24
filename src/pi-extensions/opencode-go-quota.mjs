import { readFileSync } from "node:fs";
import path from "node:path";
import { themeConfigPath } from "../config/theme-config.ts";
import { fetchOpencodeUsage } from "../integrations/opencode-usage.ts";

const GO = "opencode-go";
const FIVE_HOURS = 18_000;
const rolling = usage => usage?.windows.find(w => w.windowSeconds === FIVE_HOURS);
const longerLimit = usage => usage?.windows.some(w => w.windowSeconds > FIVE_HOURS && w.rateLimited);
const localTime = ms => new Date(ms).toLocaleString("en-GB", {
  weekday: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short",
});

function readUsage() {
  const dir = process.env.PI_CODING_AGENT_DIR;
  return fetchOpencodeUsage({
    ...(dir ? { authPath: path.join(dir, "auth.json") } : {}),
    timeoutMs: 2000,
  });
}

export function goResumeEnabled(file = path.join(path.dirname(themeConfigPath()), "go-resume.json")) {
  try {
    return JSON.parse(readFileSync(file, "utf8"))?.enabled === true;
  } catch {
    return false;
  }
}

export default function goQuota(pi) {
  installGoQuota(pi, { enabled: goResumeEnabled() });
}

export function installGoQuota(pi, { enabled = false, read = readUsage, now = Date.now, schedule = setTimeout, cancel = clearTimeout } = {}) {
  let warnedUntil = 0;
  let refreshAt = 0;
  let failure;
  let pending;
  let generation = 0;

  function clear() {
    generation++;
    failure = undefined;
    if (pending) cancel(pending.timer);
    pending = undefined;
  }
  function reset() {
    clear();
    refreshAt = warnedUntil = 0;
  }
  pi.on("session_start", reset);
  pi.on("session_shutdown", reset);
  pi.on("session_tree", clear);
  pi.on("model_select", clear);
  pi.on("agent_start", clear);
  pi.registerCommand("go-resume", {
    description: "OpenCode Go quota recovery for this tab: /go-resume [off|on|status]",
    handler(args, ctx) {
      const mode = args.trim();
      if (mode === "off" || mode === "on") {
        enabled = mode === "on";
        if (!enabled) clear();
      }
      const state = pending ? "scheduled for " + localTime(pending.at) : enabled ? "on" : "off";
      ctx.ui.notify("OpenCode Go auto-resume " + state, "info");
    },
  });

  // Attach advice to the next actual request, including a tool continuation.
  // Never start a model call just to deliver the warning.
  pi.on("context", async (event, ctx) => {
    if (!enabled || ctx.model?.provider !== GO || now() < warnedUntil) return;
    if (now() < refreshAt) return;
    const token = generation;
    const usage = await read();
    if (token !== generation || ctx.signal?.aborted) return;
    refreshAt = now() + 60_000;
    const w = rolling(usage);
    if (!w || w.usedPercent < 90 || w.rateLimited || longerLimit(usage) || w.resetAt * 1000 <= now()) return;
    warnedUntil = w.resetAt * 1000;
    const remaining = Number((100 - w.usedPercent).toFixed(2));
    const time = localTime(warnedUntil);
    const content = "PiTTy quota notice. OpenCode Go has " + remaining + "% of its five-hour quota left. " +
      "Reset is at " + time + ". Keep working within the user's deadline. " +
      "Reach a safe checkpoint soon and record progress, live jobs and the next step. " +
      "If coordinating on the board, tell peers you may be unavailable until " + time + " and identify any handoff. " +
      "If quota interrupts you, PiTTy will try to resume after reset while this session and model stay active. Do not wait or stop early.";
    return { messages: [...event.messages, { role: "custom", customType: "go-quota-warning", display: false, content, timestamp: now() }] };
  });

  pi.on("agent_end", event => {
    if (!enabled) return;
    const last = event.messages.findLast(m => m.role === "assistant");
    failure = last?.provider === GO && last.stopReason === "error" &&
      /\b429\b|rate[-_ ]?limit|quota|usage[_ -]?limit|too many requests|5[- ]?h(?:our)?s?\b/i.test(last.errorMessage ?? "")
      ? last : undefined;
  });

  // agent_end can be followed by Pi's own retry. Wait for final settlement.
  pi.on("agent_settled", async (event, ctx) => {
    const failed = failure;
    failure = undefined;
    if (event.aborted) { clear(); return; }
    if (!enabled || !failed || pending || ctx.model?.provider !== GO || ctx.model.id !== failed.model) return;
    const token = generation;
    const session = ctx.sessionManager.getSessionId();
    const current = () => token === generation && ctx.model?.provider === GO &&
      ctx.model.id === failed.model && ctx.sessionManager.getSessionId() === session;
    const usage = await read();
    if (!current()) return;
    const w = rolling(usage);
    if (!w) return ctx.ui.notify("Could not verify the OpenCode Go reset time. No wake scheduled.", "warning");
    if (!w.rateLimited || longerLimit(usage)) return;
    const resetAt = Math.ceil(w.resetAt * 1000);
    if (resetAt < now() - 30_000 || resetAt > now() + FIVE_HOURS * 1000 + 5000) return;
    const at = Math.max(now(), resetAt) + 5000;
    const notify = text => ctx.ui.notify(text, "info");
    const arm = (delay, attempt) => {
      pending = { at: now() + delay, timer: schedule(() => wake(attempt), delay) };
      pending.timer?.unref?.();
    };
    async function wake(attempt) {
      if (!current()) return;
      if (now() < at) return arm(at - now(), attempt);
      const fresh = await read();
      if (!current()) return;
      pending = undefined;
      if (longerLimit(fresh)) return notify("OpenCode Go still has a longer quota limit. Auto-resume cancelled.");
      if (!rolling(fresh) || rolling(fresh).rateLimited || !ctx.isIdle() || ctx.hasPendingMessages()) {
        if (attempt < 3) return arm(30_000, attempt + 1);
        return notify("OpenCode Go could not safely resume. Check quota and pending work.");
      }
      refreshAt = rolling(fresh).usedPercent >= 90 ? 0 : now() + 60_000;
      pi.sendMessage({
        customType: "go-quota-resume", display: true,
        content: "OpenCode Go quota is available again. Check the original deadline, board handoffs, current claims and live jobs before continuing the interrupted task. Respect stop requests. If time expired or work was reassigned, report status only. Do not repeat completed actions.",
      }, { triggerTurn: true, deliverAs: "followUp" });
    }
    arm(at - now(), 0);
    notify("OpenCode Go five-hour quota exhausted. Auto-resume at " + localTime(at) + ". Use /go-resume off to cancel.");
  });
}
