import { expect, test } from "bun:test";
import type { AssistantItem, ConversationItem, ToolItem } from "../src/types.ts";
import { ConversationModel, initialItems } from "../src/state/conversation.ts";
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

test("folds completed tool runs and keeps every assistant message in its original position", () => {
	const rows = [user("u1"), assistant("progress"), tool("one"), tool("two", "error"),
		assistant("progress2"), tool("three"), assistant("final", "stop")];
	const traces = completedTurnTraces(rows);
	expect(traces).toEqual([
		{ id: "trace:final:two", memberIds: ["one", "two"], toolCount: 2, failedCount: 1 },
		{ id: "trace:final:three", memberIds: ["three"], toolCount: 1, failedCount: 0 },
	]);
	const expectedRows = ["u1", "progress", traces[0]!.id, "progress2", traces[1]!.id, "final"];
	expect(projectTranscriptRows(rows, new Map()).rowIds).toEqual(expectedRows);
	const next = [...rows, user("u2"), assistant("working"), tool("four"), assistant("reply", "stop", "streaming")];
	expect(completedTurnTraces(next)).toEqual(traces);
	expect(projectTranscriptRows(next, new Map()).rowIds).toEqual([...expectedRows, "u2", "working", "four", "reply"]);
	expect(completedTurnTraces([...next.slice(0, -1), assistant("reply", "stop")])).toHaveLength(3);
});

test("no fold on a tool-use, unfinished, interrupted, or tool-free response", () => {
	const prefix = [user("u"), assistant("plan"), tool("one")];
	for (const terminal of [
		assistant("end", "toolUse"), assistant("end", "stop", "streaming"),
		assistant("end", "aborted"), assistant("end", "length"), assistant("end", "error", "error"),
		{ ...assistant("end", "stop"), text: "" },
	]) expect(completedTurnTraces([...prefix, terminal])).toEqual([]);
	expect(completedTurnTraces([user("u"), assistant("answer", "stop")])).toEqual([]);
	// A new user message closes preceding finished tools without a final answer.
	const closed = completedTurnTraces([...prefix, user("other")]);
	expect(closed.map(trace => trace.memberIds)).toEqual([["one"]]);
	expect(completedTurnTraces([...prefix, user("other"), assistant("answer", "stop")])).toEqual(closed);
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
	expect(trace?.memberIds.every(id => items.find(item => item.id === id)?.kind === "tool")).toBe(true);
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

test("new user messages close completed runs in restored and live history, with or without steering metadata", () => {
	for (const steeringToolCallId of [undefined, "one"]) {
		const messages = [
			{ role: "user", content: "task", timestamp: 1 },
			{ role: "assistant", content: [{ type: "text", text: "checking" }, { type: "toolCall", id: "one", name: "read", arguments: {} }], stopReason: "toolUse", timestamp: 2 },
			{ role: "toolResult", toolCallId: "one", toolName: "read", content: [{ type: "text", text: "first result" }], timestamp: 3 },
			{ role: "user", content: "also check the second file", ...(steeringToolCallId ? { steeringToolCallId } : {}), timestamp: 4 },
			{ role: "assistant", content: [{ type: "text", text: "checking the second file" }, { type: "toolCall", id: "two", name: "read", arguments: {} }], stopReason: "toolUse", timestamp: 5 },
			{ role: "toolResult", toolCallId: "two", toolName: "read", content: [{ type: "text", text: "second result" }], timestamp: 6 },
			{ role: "assistant", content: [{ type: "text", text: "finished" }], stopReason: "stop", timestamp: 7 },
		];
		const restored = initialItems(messages);
		const closed = completedTurnTraces(restored.slice(0, 4));
		expect(closed.map(trace => trace.toolCount)).toEqual([1]);
		const traces = completedTurnTraces(restored);
		expect(traces.map(trace => trace.toolCount)).toEqual([1, 1]);
		expect(traces[0]).toEqual(closed[0]);
		expect(projectTranscriptRows(restored, new Map()).rowIds).toEqual([
			restored[0]!.id, restored[1]!.id, traces[0]!.id,
			restored[3]!.id, restored[4]!.id, traces[1]!.id, restored[6]!.id,
		]);
		for (const optimistic of [false, true]) {
			const live = new ConversationModel();
			const apply = (event: Record<string, unknown>) => live.apply(event);
			let closedId: string | undefined;
			for (const [index, message] of messages.entries()) {
				if (optimistic && message.role === "user") live.optimisticUser(message.content as string);
				apply({ type: "message_start", message });
				apply({ type: "message_end", message });
				if (index === 3) {
					const first = completedTurnTraces(live.items);
					expect(first.map(trace => trace.toolCount)).toEqual([1]);
					closedId = first[0]!.id;
				}
			}
			expect(live.items.filter(item => item.kind === "user")).toHaveLength(2);
			const final = completedTurnTraces(live.items);
			expect(final.map(trace => trace.toolCount)).toEqual([1, 1]);
			expect(closedId).toBe(final[0]!.id);
		}
	}
});

test("a later user closes tools before an interrupted response while keeping its text visible", () => {
	for (const reason of ["aborted", "length", "error"]) {
		const prefix = [user("u"), tool("one"), assistant("interrupted", reason)];
		expect(completedTurnTraces(prefix)).toEqual([]);
		const closed = projectTranscriptRows([...prefix, user("correction")], new Map());
		expect(closed.rowIds).toEqual(["u", "trace:correction:one", "interrupted", "correction"]);
		expect([...closed.traces.values()].map(trace => trace.memberIds)).toEqual([["one"]]);
	}
});

test("a later user closes many finished calls, leaves active tools visible, and keeps IDs when older rows appear", () => {
	const calls = Array.from({ length: 20 }, (_, index) => tool("call-" + index));
	const rows = [user("first"), assistant("progress"), ...calls,
		tool("pending", "pending"), assistant("intermediate"), tool("last", "error"),
		tool("running", "streaming"), user("next")];
	const projection = projectTranscriptRows(rows, new Map());
	expect(projection.rowIds).toEqual([
		"first", "progress", "trace:next:call-19", "pending", "intermediate", "trace:next:last", "running", "next",
	]);
	expect([...projection.traces.values()].map(trace => trace.toolCount)).toEqual([20, 1]);
	expect(completedTurnTraces(rows.slice(10)).map(trace => trace.id)).toEqual([...projection.traces.keys()]);
	expect(completedTurnTraces([...rows, assistant("answer", "stop")])).toEqual(completedTurnTraces(rows));
});
