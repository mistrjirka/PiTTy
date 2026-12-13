import { expect, test } from "bun:test";
import { createSignal } from "solid-js";
import type { ConversationItem, ToolItem } from "../src/types.ts";
import { TranscriptRows } from "../src/ui/transcript-rows.tsx";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";

useRenderTestEnv();

test.each([
  { name: "pending tail", trailing: false, expandedTool: "a" },
  { name: "pending middle after the expanded run", trailing: true, expandedTool: "a" },
  { name: "pending middle before the expanded run", trailing: true, expandedTool: "c" },
])("keeps explicit trace expansion when $name completes", async ({ trailing, expandedTool }) => {
  const tool = (id: string, status: ToolItem["status"]): ToolItem => ({
    kind: "tool", id, toolCallId: id, name: "read", args: {}, output: "OUTPUT_" + id,
    timestamp: 3, status, isError: false,
  });
  const rows: ConversationItem[] = [
    { kind: "user", id: "first", text: "FIRST_USER", timestamp: 1, optimistic: false },
    { kind: "assistant", id: "plan", text: "VISIBLE_PLAN", thinking: "", timestamp: 2, status: "done", stopReason: "toolUse" },
    tool("a", "done"), tool("b", "pending"), ...(trailing ? [tool("c", "done")] : []),
    { kind: "assistant", id: "progress", text: "VISIBLE_PROGRESS", thinking: "", timestamp: 4, status: "done", stopReason: "toolUse" },
    { kind: "user", id: "next", text: "NEXT_USER", timestamp: 5, optimistic: false },
  ];
  const [items, setItems] = createSignal(rows);
  const [expanded, setExpanded] = createSignal(new Set<string>());
  const setup = await mount(() => (
    <box width="100%" height="100%" flexDirection="column">
      <TranscriptRows visibleItems={items} spawnGroupByFirstId={() => new Map()}
        toolExpanded={id => expanded().has(id)} toggleTool={id => setExpanded(previous => {
          const next = new Set(previous);
          if (next.has(id)) next.delete(id); else next.add(id);
          return next;
        })}
        inspectTarget={() => {}} now={() => 0} renderItem={id => <text id={id}>{
          (() => { const item = items().find(row => row.id === id); return item?.kind === "tool" ? item.output : item?.kind === "user" || item?.kind === "assistant" ? item.text : ""; })()
        }</text>} />
    </box>
  ), 100, 30);
  const flush = async () => { await setup.flush(); await setup.waitForVisualIdle({ quietFrames: 2, maxFrames: 120 }); };
  const exists = (id: string) => setup.renderer.root.findDescendantById(id);
  const click = async (id: string) => {
    const header = exists(id + "-toggle")!;
    expect(header).toBeDefined();
    await setup.mockMouse.click(header.x + 2, header.y);
    await flush();
  };

  expect(exists("b")).toBeDefined();
  expect(exists("a")).toBeUndefined();
  if (trailing) expect(exists("c")).toBeUndefined();
  await click("trace:next:" + expandedTool);
  expect(exists(expandedTool)).toBeDefined();

  setItems(items().map(item => item.id === "b" ? { ...tool("b", "done") } : item));
  await flush();
  const mergedId = "trace:next:" + (trailing ? "c" : "b");
  expect(exists(mergedId)).toBeDefined();
  expect(exists(expandedTool)).toBeDefined();
  expect(exists("a")).toBeDefined();
  expect(exists("b")).toBeDefined();
  if (trailing) expect(exists("c")).toBeDefined();
  for (const text of ["FIRST_USER", "VISIBLE_PLAN", "VISIBLE_PROGRESS", "NEXT_USER"])
    expect(setup.captureCharFrame()).toContain(text);

  // Loading earlier calls keeps the right-edge ID and the user's choice.
  const expandedRows = [...items().slice(0, 2), tool("older", "done"), ...items().slice(2)];
  setItems(expandedRows);
  await flush();
  expect(exists(mergedId)).toBeDefined();
  expect(exists("older")).toBeDefined();
  // Merely leaving the viewport must not discard the saved choice.
  setItems(expandedRows.slice(-1));
  await flush();
  setItems(expandedRows);
  await flush();
  expect(exists(expandedTool)).toBeDefined();

  await click(mergedId);
  expect(exists("a")).toBeUndefined();
  expect(exists("b")).toBeUndefined();
  setItems([...items(), { kind: "assistant", id: "later-final", text: "LATER_FINAL", thinking: "", timestamp: 6, status: "done", stopReason: "stop" }]);
  await flush();
  expect(exists("a")).toBeUndefined();
  expect(exists("b")).toBeUndefined();
  expect(setup.captureCharFrame()).toContain("LATER_FINAL");

  // Newly restored prose can split the run again. A retired expansion alias
  // must not reopen an earlier run that the user has since collapsed.
  const bIndex = items().findIndex(item => item.id === "b");
  setItems([...items().slice(0, bIndex),
    { kind: "assistant", id: "restored-prose", text: "RESTORED_PROSE", thinking: "", timestamp: 3, status: "done", stopReason: "toolUse" },
    ...items().slice(bIndex)]);
  await flush();
  expect(exists("a")).toBeUndefined();
  expect(exists("b")).toBeUndefined();
  if (trailing) expect(exists("c")).toBeUndefined();
  expect(setup.captureCharFrame()).toContain("RESTORED_PROSE");
});
