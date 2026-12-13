import { expect, test } from "bun:test";
import { createRequire } from "node:module";
import { createMemo, createSignal } from "solid-js";
import { ConversationModel, initialItems } from "../src/state/conversation.ts";
import { MessageView } from "../src/ui/message.tsx";
import { TranscriptRows } from "../src/ui/transcript-rows.tsx";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";

// The display adapter is also loaded as JavaScript by the native RPC process.
const { displayMessages } = createRequire(import.meta.url)("../src/pi-display/messages.mjs") as {
  displayMessages(messages: unknown[]): unknown[];
};

useRenderTestEnv();

test("restored transcript keeps commentary and steering visible while completed tools start collapsed", async () => {
  const assistant = (text: string, reason: string, callId?: string) => ({
    role: "assistant", stopReason: reason, timestamp: 2,
    content: [
      { type: "text", text },
      ...(callId ? [{ type: "toolCall", id: callId, name: "read", arguments: { path: callId + ".txt" } }] : []),
    ],
  });
  const result = (id: string) => ({
    role: "toolResult", toolCallId: id, toolName: "read", timestamp: 3,
    content: [{ type: "text", text: "OUTPUT_" + id }],
  });
  // This is the persisted shape seen in existing sessions. Wire serialization
  // includes both marked steering and ordinary user messages.
  const raw = [
    { role: "user", content: "REQUEST_A", timestamp: 1 },
    assistant("COMMENTARY_A", "toolUse", "first"),
    result("first"),
    { role: "user", content: "STEERING_VISIBLE", steeringToolCallId: "first", timestamp: 4 },
    assistant("COMMENTARY_B", "toolUse", "second"),
    result("second"),
    assistant("FINAL_A", "stop"),
    { role: "user", content: "REQUEST_B", timestamp: 6 },
    assistant("COMMENTARY_ABORTED", "toolUse", "interrupted"),
    result("interrupted"),
    assistant("ABORTED_REPLY", "aborted"),
    { role: "user", content: "REQUEST_C", timestamp: 9 },
    assistant("FINAL_C", "stop"),
  ];
  const items = initialItems(JSON.parse(JSON.stringify(displayMessages(raw))) as unknown[]);
  const byId = new Map(items.map(item => [item.id, item]));
  const first = items.find(item => item.kind === "tool" && item.toolCallId === "first");
  const second = items.find(item => item.kind === "tool" && item.toolCallId === "second");
  const interrupted = items.find(item => item.kind === "tool" && item.toolCallId === "interrupted");
  const boundary = items.find(item => item.kind === "user" && item.text === "STEERING_VISIBLE");
  if (!first || !second || !interrupted || !boundary) throw new Error("Restored fixture is incomplete");

  const [expanded, setExpanded] = createSignal(new Set<string>());
  const setup = await mount(() => (
    <box width="100%" height="100%" flexDirection="column">
      <TranscriptRows visibleItems={() => items} spawnGroupByFirstId={() => new Map()}
        toolExpanded={id => expanded().has(id)}
        toggleTool={id => setExpanded(current => {
          const next = new Set(current);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        })}
        inspectTarget={() => {}} now={() => 0}
        renderItem={id => {
          const item = byId.get(id);
          return item ? <MessageView item={item} showThinking thinkingExpanded={false} toolExpanded={false}/> : null;
        }}/>
    </box>
  ), 100, 90);
  const settle = async () => {
    await setup.flush();
    await setup.waitForVisualIdle({ quietFrames: 2, maxFrames: 120 });
  };
  const expectedText = [
    "REQUEST_A", "COMMENTARY_A", "STEERING_VISIBLE", "COMMENTARY_B", "FINAL_A",
    "REQUEST_B", "COMMENTARY_ABORTED", "ABORTED_REPLY", "REQUEST_C", "FINAL_C",
  ];
  const assertProseOrder = () => {
    const frame = setup.captureCharFrame();
    let previous = -1;
    for (const text of expectedText) {
      expect(frame).toContain(text);
      const position = frame.indexOf(text);
      expect(position).toBeGreaterThan(previous);
      previous = position;
    }
  };

  assertProseOrder();
  expect(setup.renderer.root.findDescendantById(first.id) === undefined).toBe(true);
  expect(setup.renderer.root.findDescendantById(second.id) === undefined).toBe(true);
  expect(setup.renderer.root.findDescendantById(interrupted.id) === undefined).toBe(true);
  expect(setup.captureCharFrame().match(/Tool trace/g)).toHaveLength(3);

  const firstTrace = "trace:" + boundary.id + ":" + first.id;
  const toggle = setup.renderer.root.findDescendantById(firstTrace + "-toggle");
  if (!toggle) throw new Error("Restored completed trace has no expansion control");
  await setup.mockMouse.click(toggle.x + 2, toggle.y);
  await settle();
  expect(setup.renderer.root.findDescendantById(first.id) !== undefined).toBe(true);
  expect(setup.renderer.root.findDescendantById(second.id) === undefined).toBe(true);
  assertProseOrder();

  await setup.mockMouse.click(toggle.x + 2, toggle.y);
  await settle();
  expect(setup.renderer.root.findDescendantById(first.id) === undefined).toBe(true);
  expect(setup.renderer.root.findDescendantById(interrupted.id) === undefined).toBe(true);
  assertProseOrder();
});


test("a later user folds completed tools without a final and keeps that expansion stable", async () => {
  const model = new ConversationModel(initialItems(displayMessages([
    { role: "user", content: "FIRST_USER", timestamp: 1 },
    { role: "assistant", stopReason: "toolUse", timestamp: 2, content: [
      { type: "text", text: "PROGRESS_ONE" },
      { type: "toolCall", id: "completed", name: "read", arguments: { path: "done.txt" } },
    ] },
    { role: "toolResult", toolCallId: "completed", toolName: "read", timestamp: 3,
      content: [{ type: "text", text: "DONE_OUTPUT" }] },
    { role: "assistant", stopReason: "toolUse", timestamp: 4,
      content: [{ type: "text", text: "PROGRESS_TWO" }] },
  ])));
  const apply = (event: Record<string, unknown>) => model.apply(event);
  apply({ type: "tool_execution_start", toolCallId: "running", toolName: "bash", args: { command: "slow command" } });
  const user = { role: "user", content: "SECOND_USER", timestamp: 5 };
  apply({ type: "message_start", message: user });
  apply({ type: "message_end", message: user });
  const [items, setItems] = createSignal([...model.items]);
  const byId = createMemo(() => new Map(items().map(item => [item.id, item])));
  const [expanded, setExpanded] = createSignal(new Set<string>());
  const completed = model.items.find(item => item.kind === "tool" && item.toolCallId === "completed");
  const running = model.items.find(item => item.kind === "tool" && item.toolCallId === "running");
  const boundary = model.items.find(item => item.kind === "user" && item.text === "SECOND_USER");
  if (!completed || !running || !boundary) throw new Error("User-boundary fixture is incomplete");
  const setup = await mount(() => (
    <box width="100%" height="100%" flexDirection="column">
      <TranscriptRows visibleItems={items} spawnGroupByFirstId={() => new Map()}
        toolExpanded={id => expanded().has(id)}
        toggleTool={id => setExpanded(current => {
          const next = new Set(current);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        })}
        inspectTarget={() => {}} now={() => 0}
        renderItem={id => <MessageView item={byId().get(id)!} showThinking thinkingExpanded={false} toolExpanded={false}/>}/>
    </box>
  ), 100, 50);
  const settle = async () => {
    await setup.flush();
    await setup.waitForVisualIdle({ quietFrames: 2, maxFrames: 120 });
  };
  const frame = setup.captureCharFrame();
  for (const text of ["FIRST_USER", "PROGRESS_ONE", "PROGRESS_TWO", "SECOND_USER"]) expect(frame).toContain(text);
  expect(frame.indexOf("PROGRESS_ONE")).toBeLessThan(frame.indexOf("PROGRESS_TWO"));
  expect(frame.indexOf("PROGRESS_TWO")).toBeLessThan(frame.indexOf("SECOND_USER"));
  expect(setup.renderer.root.findDescendantById(completed.id) === undefined).toBe(true);
  expect(setup.renderer.root.findDescendantById(running.id) !== undefined).toBe(true);
  expect(frame.match(/Tool trace/g)).toHaveLength(1);

  const trace = "trace:" + boundary.id + ":" + completed.id;
  const toggle = setup.renderer.root.findDescendantById(trace + "-toggle");
  if (!toggle) throw new Error("User boundary did not create an expandable trace");
  await setup.mockMouse.click(toggle.x + 2, toggle.y);
  await settle();
  expect(setup.renderer.root.findDescendantById(completed.id) !== undefined).toBe(true);

  apply({ type: "message_start", message: { role: "assistant", content: [], timestamp: 6 } });
  apply({ type: "message_end", message: { role: "assistant", stopReason: "stop", timestamp: 7,
    content: [{ type: "text", text: "LATER_FINAL" }] } });
  setItems([...model.items]);
  await settle();
  expect(setup.captureCharFrame()).toContain("LATER_FINAL");
  expect(setup.renderer.root.findDescendantById(trace + "-toggle") === toggle).toBe(true);
  expect(setup.renderer.root.findDescendantById(completed.id) !== undefined).toBe(true);
  expect(setup.renderer.root.findDescendantById(running.id) !== undefined).toBe(true);
  expect(expanded().has(trace)).toBe(true);
});
