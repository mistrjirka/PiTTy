/** Resolve clicks against the original Markdown span, not the wrapped terminal row. */
import { type MarkdownInlineHook, type MarkdownRenderable, type MouseEvent } from "@opentui/core";
import { createContext, useContext } from "solid-js";
import { activateMarkdownLink, resolveMarkdownLink, type MarkdownLinkActions } from "./markdown-link-action.ts";

export { webLink } from "./markdown-link-action.ts";
export const MarkdownLinkContext = createContext<MarkdownLinkActions>();

export const markdownLinkTargets: MarkdownInlineHook = (spans) =>
	spans.map((span) => {
		const raw = span.link?.url;
		return raw && resolveMarkdownLink(raw, process.cwd()) ? { ...span, target: raw } : span;
	});

/**
 * Keep the normal text-selection path. A drag, shift/alt selection or click
 * outside the original link never opens a destination. Ctrl-click copies.
 */
export function createMarkdownLinkProps(
	markdown: () => MarkdownRenderable | undefined,
	open?: (url: string, copyOnly: boolean) => void,
) {
	const actions = useContext(MarkdownLinkContext);
	const activate = open ?? ((raw: string, copyOnly: boolean) => {
		if (actions) void activateMarkdownLink(raw, copyOnly, actions);
	});
	let pressed: { x: number; y: number; url: string; copyOnly: boolean } | undefined;
	const target = (event: MouseEvent) => {
		const raw = markdown()?.targetAt(event.x, event.y);
		return raw && resolveMarkdownLink(raw, actions?.cwd ?? process.cwd()) ? raw : undefined;
	};
	return {
		inlineHook: markdownLinkTargets,
		// Keep ordinary prose on the native fast path.
		inlineHookFilter: ["http", "HTTP", "[", "<"],
		onMouseDown(event: MouseEvent) {
			pressed = undefined;
			if (event.button !== 0 || event.modifiers.shift || event.modifiers.alt) return;
			const url = target(event);
			if (url) pressed = { x: event.x, y: event.y, url, copyOnly: Boolean(event.modifiers.ctrl) };
		},
		onMouseDrag() { pressed = undefined; },
		onMouseUp(event: MouseEvent) {
			const start = pressed;
			pressed = undefined;
			if (!start || event.button !== 0 || event.modifiers.shift || event.modifiers.alt ||
				event.x !== start.x || event.y !== start.y || target(event) !== start.url ||
				Boolean(event.modifiers.ctrl) !== start.copyOnly) return;
			activate(start.url, start.copyOnly);
			event.stopPropagation();
		},
	};
}
