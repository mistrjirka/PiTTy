import { expect, test } from "bun:test";
import type { ScrollBoxRenderable } from "@opentui/core";
import { useRenderer } from "@opentui/solid";
import { createMemo, createSignal } from "solid-js";
import { ConversationModel } from "../src/state/conversation.ts";
import type { AppSignals } from "../src/state/app-signals.ts";
import { registerAppKeyboard } from "../src/tabs/app-keyboard.ts";
import type { KeyboardPorts } from "../src/tabs/app-keyboard-contracts.ts";
import { createAppTranscriptScroll, type AppTranscriptScroll } from "../src/tabs/app-transcript-scroll.ts";
import { createTabRuntime } from "../src/tabs/runtime.ts";
import type { ConversationItem } from "../src/types.ts";
import { initialMessageWindowStart, MESSAGE_LOAD_BATCH } from "../src/ui/message-window.ts";
import { TranscriptPane } from "../src/ui/transcript-pane.tsx";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";

useRenderTestEnv();

const users = (prefix = "row", count = 320): ConversationItem[] => Array.from({ length: count }, (_, i) => ({
  kind: "user", id: prefix + i, text: prefix + i, timestamp: i + 1, optimistic: false,
}));
const foldedTools = (): ConversationItem[] => [
  ...Array.from({ length: 320 }, (_, i): ConversationItem => ({
    kind: "tool", id: "tool" + i, toolCallId: "call" + i, name: "read", args: {},
    output: "output", timestamp: i + 1, status: "done", isError: false,
  })),
  { kind: "assistant", id: "final", text: "Finished", thinking: "", timestamp: 322, status: "done", stopReason: "stop" },
];

async function fixture(rows = users(), height = 18) {
  const [runtime, setRuntime] = createSignal(createTabRuntime({
    id: "history", cwd: process.cwd(), conversation: new ConversationModel(rows),
  }));
  const [revision, setRevision] = createSignal(0);
  const [tracesExpanded, setTracesExpanded] = createSignal(false);
  const [rowHeights, setRowHeights] = createSignal<Record<string, number>>({});
  const signals = {
    messageWindowStart: createSignal(initialMessageWindowStart(rows.length)),
    showJumpLatest: createSignal(false),
  } as unknown as AppSignals;
  let scroll!: ScrollBoxRenderable;
  let control!: AppTranscriptScroll;
  const observed: Array<{ top: number; start: number }> = [];
  const setup = await mount(() => {
    control = createAppTranscriptScroll({
      signals, getScroll: () => scroll, getSubagentScroll: () => undefined,
      dimensions: () => ({ width: 80, height }), inspectSubagent: () => false,
      activeRuntime: runtime, activeTabId: () => runtime().id,
      isRuntimeActive: id => runtime().id === id,
    });
    const visible = createMemo(() => {
      revision();
      return runtime().conversation.items.slice(signals.messageWindowStart[0]());
    });
    const neutral = () => undefined;
    registerAppKeyboard(new Proxy({
      activeRuntime: runtime, dimensions: () => ({ width: 80, height }),
      getScroll: () => scroll, getSubagentScroll: neutral, getPrompt: neutral,
      renderer: useRenderer(), settingsRoute: () => "closed",
      commandSuggestions: () => [], inspectSubagent: () => false,
      updateScrollPosition: control.updateScrollPosition,
    }, { get: (target, key) => Reflect.get(target, key) ?? neutral }) as unknown as KeyboardPorts);
    return <TranscriptPane
      scrollRef={value => {
        scroll = value;
        scroll.scrollAcceleration = { tick: () => 1, reset() {} };
      }}
      onScroll={up => {
        observed.push({ top: scroll.scrollTop, start: signals.messageWindowStart[0]() });
        queueMicrotask(() => control.updateScrollPosition(up));
      }}
      onFocusPrompt={() => {}} startupPhase={() => ({ kind: "ready" })} startupStartedAt={0}
      now={() => 0} frame={() => 0} itemCount={() => runtime().conversation.items.length}
      sessionDiscovery={() => ({ kind: "empty", choices: [] })} width={() => 80} height={() => height}
      onSelectSession={() => {}} hiddenCount={signals.messageWindowStart[0]}
      spawnGroupByFirstId={() => new Map()} visibleItems={visible}
      toolExpanded={tracesExpanded} toggleTool={() => setTracesExpanded(value => !value)} inspectTarget={() => {}}
      renderItem={id => <box id={id} height={rowHeights()[id] ?? 2} flexShrink={0}><text>{id}</text></box>}
      compactionView={() => ({ telemetry: undefined, smartCompactProgress: undefined, oneRoundProgress: undefined, laneTexts: undefined })}
      compactionExpanded={() => false} onToggleCompaction={() => {}} backgroundTasks={() => []}
      openBackgroundTask={() => {}} showWorkingIndicator={() => false}
    />;
  }, 80, height);
  const flush = async () => {
    await setup.flush();
    await setup.waitForVisualIdle({ quietFrames: 2, maxFrames: 120 });
  };
  return {
    setup, scroll, control, signals, observed, runtime, setRuntime, setRevision, flush,
    growRow: (id: string, height: number) => setRowHeights(current => ({ ...current, [id]: height })),
    start: () => signals.messageWindowStart[0](),
    row: (id: string) => setup.renderer.root.findDescendantById(id),
  };
}

test("wheel scrolling loads one older batch and preserves the visible message position", async () => {
  const f = await fixture();
  expect(f.start()).toBe(200);
  expect(f.setup.renderer.root.findDescendantById("load-older-messages")).toBeUndefined();
  f.scroll.verticalScrollBar.scrollPosition = 7;
  await f.flush();
  expect(f.start()).toBe(200);
  const row = f.row("row203")!;
  const beforeY = row.y;
  await f.setup.mockMouse.scroll(4, 4, "up");
  await f.flush();
  const navigation = f.observed.filter(value => value.start === 200 && value.top < 7).at(-1)!;
  expect(navigation).toBeDefined();
  expect(f.start()).toBe(200 - MESSAGE_LOAD_BATCH);
  expect(f.row("row203")).toBe(row);
  expect(row.y).toBe(beforeY + 7 - navigation.top);
  expect(f.signals.showJumpLatest[0]()).toBe(true);
  const anchoredY = row.y;
  const anchoredTop = f.scroll.scrollTop;
  // Code highlighting or delayed output measurement can grow an older row
  // after the initial prepend has already completed.
  f.growRow("row150", 12);
  await f.flush();
  expect(row.y).toBe(anchoredY);
  expect(f.scroll.scrollTop).toBe(anchoredTop + 10);
  expect(f.start()).toBe(100);
});

test("prepending tools inside a manually expanded trace preserves the visible tool", async () => {
  const f = await fixture(foldedTools());
  const trace = f.scroll.getChildren().find(row => row.id.startsWith("trace:"))!;
  const toggle = trace.findDescendantById(trace.id + "-toggle")!;
  await f.setup.mockMouse.click(toggle.x, toggle.y);
  await f.flush();
  expect(f.scroll.scrollHeight).toBeGreaterThan(f.scroll.viewport.height);
  f.scroll.verticalScrollBar.scrollPosition = 7;
  await f.flush();
  const row = f.row("tool203")!;
  const beforeY = row.y;
  await f.setup.mockMouse.scroll(4, 4, "up");
  await f.flush();
  const navigation = f.observed.filter(value => value.start === 201 && value.top < 7).at(-1)!;
  expect(navigation).toBeDefined();
  expect(f.start()).toBe(101);
  expect(f.row("tool203")).toBe(row);
  expect(row.y).toBe(beforeY + 7 - navigation.top);
  const anchoredY = row.y;
  f.growRow("tool150", 12);
  await f.flush();
  expect(row.y).toBe(anchoredY);
  expect(f.start()).toBe(101);
});

test("Page Up and scrollbar movement load history without a click", async () => {
  const f = await fixture();
  f.scroll.verticalScrollBar.scrollPosition = 12;
  await f.flush();
  f.setup.mockInput.pressKey("\u001b[5~");
  await f.flush();
  expect(f.start()).toBe(100);
  expect(f.setup.captureCharFrame()).toContain("row20");
  f.scroll.verticalScrollBar.scrollPosition = 0;
  await f.flush();
  expect(f.start()).toBe(0);
  expect(f.row("row0")).toBeDefined();
  expect(f.row("history-window-info")).toBeUndefined();
  await f.flush();
  expect(f.start()).toBe(0);
});

test("a scrollbar at the top loads history even with only two rows of scroll range", async () => {
  const f = await fixture(users(), 240);
  expect(f.scroll.scrollHeight - f.scroll.viewport.height).toBe(2);
  expect(f.start()).toBe(200);
  f.scroll.verticalScrollBar.scrollPosition = 0;
  await f.flush();
  expect(f.start()).toBe(100);
});

test("a folded window with no scroll range loads only on upward input and stops at the oldest item", async () => {
  const f = await fixture(foldedTools());
  expect(f.scroll.scrollTop).toBe(0);
  expect(f.scroll.scrollHeight).toBeLessThanOrEqual(f.scroll.viewport.height);
  expect(f.start()).toBe(201);
  await f.flush();
  expect(f.start()).toBe(201);
  await f.setup.mockMouse.scroll(4, 2, "up");
  await f.flush();
  expect(f.start()).toBe(101);
  await f.flush();
  expect(f.start()).toBe(101);
  f.setup.mockInput.pressKey("\u001b[5~");
  await f.flush();
  expect(f.start()).toBe(1);
  f.setup.mockInput.pressKey("HOME", { ctrl: true });
  await f.flush();
  expect(f.start()).toBe(0);
  await f.setup.mockMouse.scroll(4, 2, "up");
  await f.flush();
  expect(f.start()).toBe(0);
});

for (const sameRuntime of [false, true]) {
  test("pending history load does not move a " + (sameRuntime ? "reloaded session" : "different tab"), async () => {
    const f = await fixture();
    f.control.loadOlderMessages();
    expect(f.start()).toBe(100);
    f.control.loadOlderMessages();
    expect(f.start()).toBe(100);
    const next = new ConversationModel(users("next"));
    if (sameRuntime) {
      f.runtime().conversation = next;
      f.setRevision(value => value + 1);
    } else {
      f.setRuntime(createTabRuntime({ id: "other", cwd: process.cwd(), conversation: next }));
    }
    f.control.resetMessageWindow();
    f.control.scrollToBottom();
    await f.flush();
    expect(f.start()).toBe(200);
    expect(f.signals.showJumpLatest[0]()).toBe(false);
    expect(f.setup.captureCharFrame()).toContain("next319");
    expect(f.setup.captureCharFrame()).not.toContain("row");
  });
}
