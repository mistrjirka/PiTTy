import { describe, expect, test } from "bun:test";
import type { ClipboardReadResult, TextareaRenderable } from "@opentui/core";
import { createSignal } from "solid-js";
import { PromptImageStore, promptImageDeletionRange, promptImageStore } from "../src/state/prompt-images.ts";
import { PiRpcClient } from "../src/rpc/pi-rpc-client.ts";
import { createPromptDraftActions } from "../src/tabs/prompt-draft-actions.ts";
import { createTabRuntime } from "../src/tabs/runtime.ts";
import { PromptComposer } from "../src/ui/prompt-composer.tsx";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";

useRenderTestEnv();
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j+5sAAAAASUVORK5CYII=", "base64");
const image = { type: "image" as const, mimeType: "image/png", data: png.toString("base64") };

describe("clipboard image attachments", () => {
	test("keeps image bytes separate from text and resolves references in prompt order", () => {
		const store = new PromptImageStore();
		const a = store.add(png, "image/png");
		const b = store.add(png, "image/png");
		expect(a).not.toBe(b);
		expect(store.resolve(b + " explain " + a)).toEqual([image, image]);
		expect(store.resolve("ordinary text")).toEqual([]);
		expect(() => new PromptImageStore().resolve(a)).toThrow("no longer available");
		expect(promptImageDeletionRange(a, a.length, "backward")).toEqual({ start: 0, end: a.length });
	});

	test("includes actual images in prompt, steering, follow-up, and queue edits", async () => {
		const token = promptImageStore.add(png, "image/png");
		const client = new PiRpcClient({ cwd: process.cwd() });
		const requests: Record<string, unknown>[] = [];
		(client as unknown as { request: (command: Record<string, unknown>) => Promise<unknown> }).request = async (command) => {
			requests.push(command);
			return { success: true, data: { revision: 1, messages: [] } };
		};
		await client.prompt(token, "steer");
		await client.steer("explain " + token);
		await client.followUp(token);
		await client.updateQueuedMessage("id", "new " + token, 1, token);
		await client.updateQueuedMessage("id", "no image", 1, token);
		await client.updateQueuedMessage("id", token, 1, "no image");
		await client.prompt("ordinary text");
		expect(requests.slice(0, 3).map((r) => r.images)).toEqual([[image], [image], [image]]);
		expect(requests[3]?.images).toBeUndefined();
		expect(requests[4]?.images).toEqual([]);
		expect(requests[5]?.images).toEqual([image]);
		expect(requests[6]?.images).toBeUndefined();
	});

	async function fixture(readClipboard: () => Promise<ClipboardReadResult>) {
		const runtime = createTabRuntime({ id: "image-test", cwd: process.cwd() });
		let key = "session-a";
		let editor: TextareaRenderable | undefined;
		const [text, setText] = createSignal("");
		const [, setCursor] = createSignal(0);
		const [, setSuggestion] = createSignal(0);
		const drafts = createPromptDraftActions({
			cwd: process.cwd(), currentSessionKey: () => key,
			revision: () => 0, activeRuntime: () => runtime, isRuntimeActive: () => true,
			getPrompt: () => editor, setPromptText: setText, setPromptCursorOffset: setCursor,
			setCommandSuggestionIndex: setSuggestion, toast: () => {}, readClipboard,
		});
		const setup = await mount(() => (
			<PromptComposer streaming={() => false} focused={() => true}
				placeholder={() => text() ? null : "Ask Pi anything…"}
				onEditor={(value) => { editor = value; }}
				onPaste={drafts.handlePromptPaste} onKeyDown={drafts.handlePromptKeyDown}
				onMouseDown={() => {}} onContentChange={() => { drafts.currentDrafts().main = editor?.plainText ?? ""; }}
				onCursorChange={() => {}} onSubmit={() => {}} />
		));
		return { setup, drafts, editor: () => editor!, switchSession: () => { key = "session-b"; } };
	}

	test("Ctrl+V attaches an image in a focused real editor, and text still pastes", async () => {
		let result: ClipboardReadResult = { status: "read", representation: { bytes: png, mimeType: "image/png" } };
		const f = await fixture(async () => result);
		f.setup.mockInput.pressKey("v", { ctrl: true });
		await new Promise((resolve) => setTimeout(resolve, 25));
		const token = f.editor().plainText.trim();
		expect(token).toMatch(/^\[Image #[a-f0-9]{16}\]$/);
		expect(promptImageStore.resolve(token)).toEqual([image]);
		result = { status: "read", representation: { bytes: Buffer.from("explain"), mimeType: "text/plain" } };
		f.setup.mockInput.pressKey("v", { ctrl: true });
		await new Promise((resolve) => setTimeout(resolve, 25));
		expect(f.editor().plainText).toBe(token + " explain");
		f.editor().cursorOffset = token.length;
		f.setup.mockInput.pressKey("BACKSPACE");
		await f.setup.flush();
		expect(f.editor().plainText).toBe(" explain");
	});

	test("a delayed clipboard read cannot attach to a different session", async () => {
		let complete!: (result: ClipboardReadResult) => void;
		const f = await fixture(() => new Promise((resolve) => { complete = resolve; }));
		f.setup.mockInput.pressKey("v", { ctrl: true });
		await new Promise((resolve) => setTimeout(resolve, 5));
		f.switchSession();
		complete({ status: "read", representation: { bytes: png, mimeType: "image/png" } });
		await new Promise((resolve) => setTimeout(resolve, 10));
		expect(f.editor().plainText).toBe("");
	});
});
