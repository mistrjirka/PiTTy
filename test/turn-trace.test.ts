import { expect, test } from "bun:test";
import type { AssistantItem, ConversationItem, ToolItem } from "../src/types.ts";
import { initialItems } from "../src/state/conversation.ts";
import { completedTurnTraces, projectTranscriptRows } from "../src/ui/turn-trace.ts";
import { spawnGroupId, type SpawnGroup } from "../src/ui/spawn-group.tsx";

const user = (id: string): ConversationItem => ({
	kind: "user", id, text: id, timestamp: 1, optimistic: false,
});
const assistant = (id: string, stopReason = "toolUse", status: AssistantItem["status"] = "done"): AssistantItem => ({
	kind: "assistant", id, text: id, thinking: "", stopReason, status, timestamp: 2,
});
const tool = (id: string, status: ToolItem["status"] = "done"): ToolItem => ({
	kind: "tool", id, toolCallId: id + "-call", name: "read", args: {}, output: id,
	timestamp: 3, status, isError: status === "error",
});

test("folds all completed intermediate messages and tools, never the user or final answer", () => {
	const rows = [user("u1"), assistant("progress"), tool("one"), tool("two", "error"),
		assistant("progress2"), tool("three"), assistant("final", "stop")];
	const [trace] = completedTurnTraces(rows);
	expect(trace).toEqual({ id: "trace:final:three", memberIds: ["progress", "one", "two", "progress2", "three"],
		toolCount: 3, failedCount: 1, assistantCount: 2 });
	expect(projectTranscriptRows(rows, new Map()).rowIds).toEqual(["u1", trace!.id, "final"]);
	const next = [...rows, user("u2"), assistant("working"), tool("four"), assistant("reply", "stop", "streaming")];
	expect(completedTurnTraces(next)).toEqual([trace!]);
	expect(projectTranscriptRows(next, new Map()).rowIds).toEqual(["u1", trace!.id, "final", "u2", "working", "four", "reply"]);
	expect(completedTurnTraces([...next.slice(0, -1), assistant("reply", "stop")])).toHaveLength(2);
});

test("no fold on a tool-use, unfinished, interrupted, or tool-free response", () => {
	const prefix = [user("u"), assistant("plan"), tool("one")];
	for (const terminal of [
		assistant("end", "toolUse"), assistant("end", "stop", "streaming"),
		assistant("end", "aborted"), assistant("end", "length"), assistant("end", "error", "error"),
		{ ...assistant("end", "stop"), text: "" },
	]) expect(completedTurnTraces([...prefix, terminal])).toEqual([]);
	expect(completedTurnTraces([user("u"), assistant("answer", "stop")])).toEqual([]);
	// An unrelated later answer must not fold the abandoned work.
	expect(completedTurnTraces([...prefix, user("other"), assistant("answer", "stop")])).toEqual([]);
});

test("keeps notices, active tools, and interrupted requests visible in their original order", () => {
	const notice: ConversationItem = { kind: "system", id: "notice", tone: "warning", timestamp: 4, text: "warning" };
	const rows = [user("u"), tool("one"), notice, tool("live", "pending"), tool("two"), assistant("answer", "stop")];
	const p = projectTranscriptRows(rows, new Map());
	expect(p.rowIds).toEqual(["u", "trace:answer:one", "notice", "live", "trace:answer:two", "answer"]);
	expect(p.traces.size).toBe(2);
});

test("restored history and clipped windows retain the same right-edge trace identity", () => {
	const items = initialItems([
		{ role: "user", content: "task", timestamp: 1 },
		{ role: "assistant", content: [{type: "text", text: "planning"}, {type: "toolCall", id: "x", name: "read", arguments: {}}], stopReason: "toolUse", timestamp: 2 },
		{ role: "toolResult", toolCallId: "x", toolName: "read", content: [{type: "text", text: "output"}], timestamp: 3 },
		{ role: "assistant", content: [{type: "text", text: "finished"}], stopReason: "stop", timestamp: 4 },
	]);
	const [trace] = completedTurnTraces(items);
	expect(trace?.toolCount).toBe(1);
	expect(trace?.assistantCount).toBe(1);
	expect(completedTurnTraces(items.slice(-2))[0]?.id).toBe(trace?.id);
});

test("spawn groups nest within a trace and cannot swallow a live member across its boundary", () => {
	const group: SpawnGroup = { id: spawnGroupId("one"), memberIds: ["one", "two"], targets: [] };
	const groups = new Map([["one", group]]);
	const rows = [user("u"), tool("one"), tool("two"), assistant("answer", "stop")];
	const p = projectTranscriptRows(rows, groups);
	expect(p.rowIds).toEqual(["u", "trace:answer:two", "answer"]);
	expect(p.traces.get("trace:answer:two")?.rowIds).toEqual([group.id]);
	expect(p.spawns.get(group.id)).toBe(group);
	const open = projectTranscriptRows([user("u"), tool("one"), tool("two", "streaming"), assistant("answer", "stop")], groups);
	expect(open.rowIds).toEqual(["u", "trace:answer:one", "two", "answer"]);
	expect(open.spawns.size).toBe(0);
});
