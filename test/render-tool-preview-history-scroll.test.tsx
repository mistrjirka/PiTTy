import { expect, test } from "bun:test";
import type { ScrollBoxRenderable } from "@opentui/core";
import { createMemo, createSignal } from "solid-js";
import { ConversationModel } from "../src/state/conversation.ts";
import type { AppSignals } from "../src/state/app-signals.ts";
import { createAppTranscriptScroll } from "../src/tabs/app-transcript-scroll.ts";
import { createTabRuntime } from "../src/tabs/runtime.ts";
import type { ConversationItem } from "../src/types.ts";
import { initialMessageWindowStart, MESSAGE_LOAD_BATCH } from "../src/ui/message-window.ts";
import { MessageView } from "../src/ui/message.tsx";
import { TranscriptPane } from "../src/ui/transcript-pane.tsx";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";

useRenderTestEnv();

async function fixture(height: number) {
  const rows: ConversationItem[] = [
    ...Array.from({ length: 240 }, (_, index): ConversationItem => ({
      kind: "tool", id: "old-" + index, toolCallId: "old-call-" + index,
      name: "read", args: {}, output: "old result", status: "done", isError: false, timestamp: index + 1,
    })),
    { kind: "user", id: "current-user", text: "CURRENT_REQUEST", timestamp: 241, optimistic: false },
    { kind: "tool", id: "live", toolCallId: "live-call", name: "bash", args: { command: "work" },
      output: Array.from({ length: 20 }, (_, index) => "PREVIEW_ROW_" + index).join("\n"),
      status: "streaming", isError: false, timestamp: 242 },
  ];
  const byId = new Map(rows.map(row => [row.id, row]));
  const runtime = createTabRuntime({ id: "preview-history", cwd: process.cwd(), conversation: new ConversationModel(rows) });
  const signals = {
    messageWindowStart: createSignal(initialMessageWindowStart(rows.length)),
    showJumpLatest: createSignal(false),
  } as unknown as AppSignals;
  let scroll!: ScrollBoxRenderable;
  const setup = await mount(() => {
    const controller = createAppTranscriptScroll({
      signals, getScroll: () => scroll, getSubagentScroll: () => undefined,
      dimensions: () => ({ width: 100, height }), inspectSubagent: () => false,
      activeRuntime: () => runtime, activeTabId: () => runtime.id, isRuntimeActive: id => id === runtime.id,
    });
    const visible = createMemo(() => rows.slice(signals.messageWindowStart[0]()));
    return <TranscriptPane
      scrollRef={value => {
        scroll = value;
        scroll.scrollAcceleration = { tick: () => 1, reset() {} };
      }}
      onScroll={up => queueMicrotask(() => controller.updateScrollPosition(up))}
      onFocusPrompt={() => {}} startupPhase={() => ({ kind: "ready" })} startupStartedAt={0}
      now={() => 0} frame={() => 0} itemCount={() => rows.length}
      sessionDiscovery={() => ({ kind: "empty", choices: [] })} width={() => 100} height={() => height}
      onSelectSession={() => {}} hiddenCount={signals.messageWindowStart[0]}
      spawnGroupByFirstId={() => new Map()} visibleItems={visible}
      toolExpanded={id => id === "live"} toggleTool={() => {}} inspectTarget={() => {}}
      renderItem={id => <MessageView item={byId.get(id)!} showThinking thinkingExpanded={false}
        toolExpanded={id === "live"}/>}
      compactionView={() => ({ telemetry: undefined, smartCompactProgress: undefined,
        oneRoundProgress: undefined, laneTexts: undefined })}
      compactionExpanded={() => false} onToggleCompaction={() => {}} backgroundTasks={() => []}
      openBackgroundTask={() => {}} showWorkingIndicator={() => false}
    />;
  }, 100, height);
  const settle = async () => {
    await setup.flush();
    await setup.waitForVisualIdle({ quietFrames: 2, maxFrames: 120 });
  };
  return { setup, scroll, settle, start: signals.messageWindowStart[0] };
}

test("upward wheel over a tool preview loads history when the transcript has no scroll range", async () => {
  const f = await fixture(50);
  expect(f.scroll.scrollHeight).toBeLessThanOrEqual(f.scroll.viewport.height);
  expect(f.scroll.scrollTop).toBe(0);
  const start = f.start();
  expect(start).toBeGreaterThan(MESSAGE_LOAD_BATCH);
  const preview = f.setup.renderer.root.findDescendantById("live-output-preview");
  if (!preview?.visible) throw new Error("Visible real tool preview missing");
  await f.setup.mockMouse.scroll(preview.x + 2, preview.y + 1, "up");
  await f.settle();
  expect(f.start()).toBe(start - MESSAGE_LOAD_BATCH);

  const toggle = f.setup.renderer.root.findDescendantById("live-output-scroll-toggle");
  if (!toggle) throw new Error("Output scroll ownership toggle missing");
  await f.setup.mockMouse.click(toggle.x + 2, toggle.y);
  await f.settle();
  const inner = f.setup.renderer.root.findDescendantById("live-output-scroll") as ScrollBoxRenderable | undefined;
  if (!inner?.visible) throw new Error("Explicit tool output scrollbox missing");
  const afterLoad = f.start();
  await f.setup.mockMouse.scroll(inner.x + 2, inner.y + 1, "up");
  await f.settle();
  expect(f.start()).toBe(afterLoad);
});

test("tool preview wheel still moves the transcript once when it has scroll range", async () => {
  const f = await fixture(18);
  const before = f.scroll.scrollTop;
  expect(before).toBeGreaterThan(0);
  const preview = f.setup.renderer.root.findDescendantById("live-output-preview");
  if (!preview?.visible) throw new Error("Visible real tool preview missing");
  const y = Math.min(preview.y + preview.height - 1, f.scroll.viewport.y + f.scroll.viewport.height - 2);
  expect(y).toBeGreaterThanOrEqual(preview.y);
  await f.setup.mockMouse.scroll(preview.x + 2, y, "up");
  await f.settle();
  expect(f.scroll.scrollTop).toBe(Math.max(0, before - 3));
});
