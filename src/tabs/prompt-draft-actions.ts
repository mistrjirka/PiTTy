/** One session's prompt draft and collapsed-paste editing policy. */
import { PasteEvent, type KeyEvent, type TextareaRenderable, type ClipboardReadResult } from "@opentui/core";
import { promptImageDeletionRange, promptImageStore, PROMPT_IMAGE_TYPES } from "../state/prompt-images.ts";
import { readPromptClipboard } from "./prompt-clipboard.ts";
import type { Setter } from "solid-js";
import { queuedPromptMatchesDraft, type SessionDrafts, sessionDrafts } from "../state/input-continuity.ts";
import { createPromptPasteBlock, expandPromptPasteTokens, insertPromptPasteBlock, promptPasteDeletionRange, promptPasteRange, prunePromptPasteBlocks, shouldCollapsePromptPaste } from "../state/paste-blocks.ts";
import type { Toast } from "../types.ts";
import type { ConversationTabRuntime } from "./runtime.ts";
import { promptPlaceholder } from "../ui/prompt-composer.tsx";

export interface PromptDraftPorts {
	cwd: string;
	currentSessionKey: () => string;
	revision: () => number;
	activeRuntime: () => ConversationTabRuntime;
	isRuntimeActive: (id: string) => boolean;
	getPrompt: () => TextareaRenderable | undefined;
	setPromptText: Setter<string>;
	setPromptCursorOffset: Setter<number>;
	setCommandSuggestionIndex: Setter<number>;
	toast: (text: string, tone: Toast["tone"], duration?: number) => void;
	readClipboard?: () => Promise<ClipboardReadResult>;
}

export interface PromptDraftActions {
	currentDrafts: () => SessionDrafts;
	syncPromptPlaceholder: (text: string) => void;
	syncMainDraft: (text: string, preservePastes?: boolean) => void;
	clearMainDraft: () => void;
	runtimeMainDraftText: (runtime: ConversationTabRuntime) => string;
	clearRuntimeMainDraft: (runtime: ConversationTabRuntime) => void;
	syncRuntimeMainDraft: (runtime: ConversationTabRuntime, text: string) => void;
	clearRuntimeMainDraftIfMatches: (
		runtime: ConversationTabRuntime,
		expected: string,
	) => void;
	promptValue: () => string;
	expandedPromptText: () => string;
	expandCollapsedPromptPaste: (blockId: string) => void;
	handlePromptKeyDown: (event: KeyEvent) => void;
	handlePromptPaste: (event: PasteEvent) => void;
}

export function createPromptDraftActions(
	ports: PromptDraftPorts,
): PromptDraftActions {
	const currentDrafts = () => {
		ports.revision();
		return sessionDrafts(
			ports.activeRuntime().drafts,
			ports.currentSessionKey(),
		);
	};
	const mainPromptPlaceholder = () =>
		promptPlaceholder(ports.activeRuntime().conversation.isStreaming);
	const syncPromptPlaceholder = (text: string) => {
		const prompt = ports.getPrompt();
		if (prompt)
			prompt.placeholder = text.length > 0 ? null : mainPromptPlaceholder();
	};
	const syncMainDraft = (text: string, preservePastes = false) => {
		const prompt = ports.getPrompt();
		const drafts = currentDrafts();
		drafts.main = text;
		drafts.mainPastes = preservePastes
			? prunePromptPasteBlocks(text, drafts.mainPastes)
			: [];
		if (prompt && prompt.plainText !== text) prompt.setText(text);
		syncPromptPlaceholder(text);
		ports.setPromptText(text);
		ports.setPromptCursorOffset(prompt?.cursorOffset ?? text.length);
	};
	const clearMainDraft = () => {
		const prompt = ports.getPrompt();
		const drafts = currentDrafts();
		drafts.main = "";
		drafts.mainPastes = [];
		prompt?.clear();
		syncPromptPlaceholder("");
		ports.setPromptText("");
		ports.setPromptCursorOffset(0);
	};
	const runtimeMainDraftText = (runtime: ConversationTabRuntime): string => {
		const drafts = sessionDrafts(
			runtime.drafts,
			runtime.sessionState?.sessionId ?? ports.cwd,
		);
		return expandPromptPasteTokens(drafts.main, drafts.mainPastes);
	};
	const syncRuntimeMainDraft = (runtime: ConversationTabRuntime, text: string): void => {
		if (ports.isRuntimeActive(runtime.id)) {
			syncMainDraft(text);
			return;
		}
		const drafts = sessionDrafts(runtime.drafts, runtime.sessionState?.sessionId ?? ports.cwd);
		drafts.main = text;
		drafts.mainPastes = [];
	};
	const clearRuntimeMainDraft = (runtime: ConversationTabRuntime): void => {
		if (ports.isRuntimeActive(runtime.id)) {
			clearMainDraft();
			return;
		}
		const drafts = sessionDrafts(
			runtime.drafts,
			runtime.sessionState?.sessionId ?? ports.cwd,
		);
		drafts.main = "";
		drafts.mainPastes = [];
	};
	const clearRuntimeMainDraftIfMatches = (
		runtime: ConversationTabRuntime,
		expected: string,
	): void => {
		if (queuedPromptMatchesDraft(runtimeMainDraftText(runtime), expected))
			clearRuntimeMainDraft(runtime);
	};
	const promptValue = () =>
		ports.getPrompt()?.plainText ?? currentDrafts().main;
	const expandedPromptText = () =>
		expandPromptPasteTokens(promptValue(), currentDrafts().mainPastes);
	const expandCollapsedPromptPaste = (blockId: string) => {
		const prompt = ports.getPrompt();
		const drafts = currentDrafts();
		const block = drafts.mainPastes.find((entry) => entry.id === blockId);
		if (!block) return;
		const range = promptPasteRange(drafts.main, block);
		if (!range) return;
		const nextText = `${drafts.main.slice(0, range.start)}${block.text}${drafts.main.slice(range.end)}`;
		drafts.main = nextText;
		drafts.mainPastes = drafts.mainPastes.filter(
			(entry) => entry.id !== blockId,
		);
		if (prompt) {
			prompt.placeholder = null;
			prompt.replaceText(nextText);
			prompt.cursorOffset = range.start + block.text.length;
			prompt.focus();
		}
		ports.setPromptText(nextText);
		ports.setPromptCursorOffset(
			prompt?.cursorOffset ?? range.start + block.text.length,
		);
		ports.setCommandSuggestionIndex(0);
	};
	const handlePromptKeyDown = (event: KeyEvent) => {
		const prompt = ports.getPrompt();
		if (prompt?.focused && event.name === "v" && event.ctrl && !event.meta && !event.option && !event.super) {
			event.preventDefault();
			event.stopPropagation();
			void pasteClipboard();
			return;
		}
		if (!prompt || (event.name !== "backspace" && event.name !== "delete"))
			return;
		const direction = event.name === "backspace" ? "backward" : "forward";
		const range = promptPasteDeletionRange(
			prompt.plainText,
			currentDrafts().mainPastes,
			prompt.cursorOffset,
			direction,
			prompt.getSelection(),
		) ?? promptImageDeletionRange(prompt.plainText, prompt.cursorOffset, direction, prompt.getSelection());
		if (!range) return;
		event.preventDefault();
		event.stopPropagation();
		const nextText = `${prompt.plainText.slice(0, range.start)}${prompt.plainText.slice(range.end)}`;
		const nextCursor = Math.min(range.start, nextText.length);
		prompt.replaceText(nextText);
		prompt.cursorOffset = nextCursor;
		const drafts = currentDrafts();
		drafts.main = nextText;
		drafts.mainPastes = prunePromptPasteBlocks(nextText, drafts.mainPastes);
		syncPromptPlaceholder(nextText);
		ports.setPromptText(nextText);
		ports.setPromptCursorOffset(nextCursor);
		ports.setCommandSuggestionIndex(0);
	};
	const handlePromptPaste = (event: PasteEvent) => {
		const prompt = ports.getPrompt();
		const text = new TextDecoder().decode(event.bytes);
		if (!shouldCollapsePromptPaste(text)) return;
		event.preventDefault();
		event.stopPropagation();
		const drafts = currentDrafts();
		const existing = drafts.mainPastes.find(
			(block) => block.text === text && drafts.main.includes(block.token),
		);
		if (existing) {
			expandCollapsedPromptPaste(existing.id);
			ports.toast("Pasted block expanded for editing.", "info");
			return;
		}
		const block = createPromptPasteBlock(text, drafts.mainPastes);
		const currentText = prompt?.plainText ?? drafts.main;
		const selection = prompt?.getSelection();
		const insertionStart =
			selection?.start ?? prompt?.cursorOffset ?? currentText.length;
		const insertionEnd = selection?.end ?? insertionStart;
		const insertion = insertPromptPasteBlock(
			currentText,
			block,
			insertionStart,
			insertionEnd,
		);
		const nextText = insertion.text;
		const nextBlocks = prunePromptPasteBlocks(nextText, [
			...drafts.mainPastes,
			insertion.block,
		]);
		drafts.main = nextText;
		drafts.mainPastes = nextBlocks;
		if (prompt) {
			// OpenTUI stores placeholder rendering separately from editor text. Clear
			// it synchronously before replacing an untouched editor's contents.
			prompt.placeholder = null;
			prompt.replaceText(nextText);
			prompt.cursorOffset =
				insertion.end + insertion.block.trailingSeparator!.length;
		}
		ports.setPromptText(nextText);
		ports.setPromptCursorOffset(
			insertion.end + insertion.block.trailingSeparator!.length,
		);
		ports.setCommandSuggestionIndex(0);
		ports.toast(
			`Pasted ${block.lineCount} line${block.lineCount === 1 ? "" : "s"}. Paste again or click to expand.`,
			"info",
		);
	};

	let clipboardPending = false;
	const pasteClipboard = async () => {
		const prompt = ports.getPrompt();
		if (!prompt || clipboardPending) return;
		const runtimeId = ports.activeRuntime().id;
		const sessionKey = ports.currentSessionKey();
		const originalText = prompt.plainText;
		const originalCursor = prompt.cursorOffset;
		const originalSelection = prompt.getSelection();
		clipboardPending = true;
		try {
			const result = await (ports.readClipboard ?? readPromptClipboard)();
			// A slow clipboard request must never paste into a different draft.
			if (ports.getPrompt() !== prompt || !prompt.focused ||
				ports.activeRuntime().id !== runtimeId || ports.currentSessionKey() !== sessionKey ||
				prompt.plainText !== originalText || prompt.cursorOffset !== originalCursor ||
				JSON.stringify(prompt.getSelection()) !== JSON.stringify(originalSelection)) return;
			if (result.status !== "read") {
				if (result.status === "limit-exceeded") ports.toast("Clipboard exceeds the 16 MiB limit.", "warning");
				else if (result.status === "empty") ports.toast("Clipboard is empty.", "info");
				else ports.toast("Cannot read the host clipboard. Use your terminal's paste shortcut for text.", "warning");
				return;
			}
			const { bytes, mimeType } = result.representation;
			if ((PROMPT_IMAGE_TYPES as readonly string[]).includes(mimeType)) {
				const token = promptImageStore.add(bytes, mimeType);
				const start = originalSelection?.start ?? originalCursor;
				const end = originalSelection?.end ?? start;
				const leading = start > 0 && !/\s/.test(originalText[start - 1] ?? "") ? " " : "";
				const trailing = end === originalText.length || !/\s/.test(originalText[end] ?? "") ? " " : "";
				const inserted = leading + token + trailing;
				syncMainDraft(originalText.slice(0, start) + inserted + originalText.slice(end), true);
				prompt.cursorOffset = start + inserted.length;
				ports.setPromptCursorOffset(prompt.cursorOffset);
				ports.setCommandSuggestionIndex(0);
				ports.toast("Image attached. Delete its reference to remove it.", "success");
			} else if (mimeType.startsWith("text/plain")) {
				const event = new PasteEvent(bytes);
				handlePromptPaste(event);
				if (!event.defaultPrevented) {
					prompt.deleteSelection();
					prompt.insertText(new TextDecoder().decode(bytes));
				}
			} else {
				ports.toast("Unsupported clipboard content.", "warning");
			}
		} catch (error) {
			ports.toast(error instanceof Error ? error.message : String(error), "warning");
		} finally {
			clipboardPending = false;
		}
	};

	return {
		currentDrafts,
		syncPromptPlaceholder,
		syncMainDraft,
		clearMainDraft,
		runtimeMainDraftText,
		clearRuntimeMainDraft,
		syncRuntimeMainDraft,
		clearRuntimeMainDraftIfMatches,
		promptValue,
		expandedPromptText,
		expandCollapsedPromptPaste,
		handlePromptKeyDown,
		handlePromptPaste,
	};
}
