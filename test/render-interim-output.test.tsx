import { expect, test } from "bun:test";
import { ConversationModel, initialItems } from "../src/state/conversation.ts";
import type { PiEvent } from "../src/types.ts";
import { MessageView } from "../src/ui/message.tsx";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";

useRenderTestEnv();

test("keeps interim assistant text visible during an active agent_wait and after reload", async () => {
	const model = new ConversationModel();
	const answer = "The test is on step 2 of 8.";
	const message = {
		role: "assistant",
		timestamp: 1,
		stopReason: "toolUse",
		content: [
			{ type: "thinking", thinking: "Checking status" },
			{ type: "text", text: answer },
			{ type: "toolCall", id: "wait1", name: "agent_wait", arguments: { agent_id: "mai", timeout_seconds: 2400 } },
		],
	};
	const feed = (value: Record<string, unknown>) => model.apply(value as PiEvent);
	feed({ type: "agent_start" });
	feed({ type: "message_start", message: { ...message, content: [] } });
	feed({ type: "message_update", assistantMessageEvent: { type: "text_delta", contentIndex: 1, delta: answer } });
	expect(model.items.find((item) => item.kind === "assistant")).toMatchObject({ text: answer });
	feed({ type: "message_end", message });
	feed({ type: "tool_execution_start", toolCallId: "wait1", toolName: "agent_wait", args: { agent_id: "mai", timeout_seconds: 2400 } });
	expect(model.items[0]).toMatchObject({ kind: "assistant", status: "done", text: answer });
	expect(model.items[1]).toMatchObject({ kind: "tool", status: "streaming" });
	const setup = await mount(() => (
		<box flexDirection="column">
			{model.items.map((item) => <MessageView item={item} showThinking thinkingExpanded={false} toolExpanded={false} />)}
		</box>
	), 90, 25);
	expect(setup.captureCharFrame()).toContain(answer);
	expect(initialItems([message]).find((item) => item.kind === "assistant")).toMatchObject({ text: answer });
});
