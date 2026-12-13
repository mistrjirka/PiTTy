/** Keep the Markdown parser's math delimiters, links and code spans intact. */
import {
	BoxRenderable, ScrollBoxRenderable, TextRenderable,
	type MarkdownInlineHook, type MarkdownOptions, type MarkdownRenderable,
} from "@opentui/core";
import { renderMathInTerminal } from "./math-layout.ts";
import { createMarkdownLinkProps } from "./markdown-links.ts";
import { colors } from "./theme.ts";

export function createMathMarkdownProps(
	parent: () => MarkdownRenderable | undefined,
	fallback?: MarkdownOptions["renderBlock"],
) {
	const links = createMarkdownLinkProps(parent);
	const inlineHook: MarkdownInlineHook = (spans, context) =>
		links.inlineHook(spans.map(span => {
			if (span.math === undefined || span.code) return span;
			const rendered = renderMathInTerminal(span.math, "inline");
			// Preserve the original expression on unsupported input; do not silently
			// strip unknown commands or turn them into another equation.
			return { ...span, text: rendered ?? "$" + span.math + "$" };
		}), context);
	const renderBlock: NonNullable<MarkdownOptions["renderBlock"]> = (block, context) => {
		if (block.kind !== "code" || block.lang !== "math" || !block.closed)
			return fallback?.(block, context);
		const markdown = parent();
		const content = renderMathInTerminal(block.text, "display");
		if (!markdown || !content) return undefined;
		const ctx = markdown.ctx;
		const lines = content.split("\n");
		const columns = Math.max(1, ...lines.map(line => Bun.stringWidth(line)));
		const panel = new BoxRenderable(ctx, {
			id: markdown.id + "-math-" + block.index, width: "100%",
			flexDirection: "column", flexShrink: 0, paddingLeft: 1,
			marginTop: 1, marginBottom: 1,
		});
		const view = new ScrollBoxRenderable(ctx, {
			id: panel.id + "-scroll", width: "100%", height: lines.length + 1,
			scrollX: true, scrollY: false, flexShrink: 0, focusable: false, viewportCulling: true,
			horizontalScrollbarOptions: { showArrows: true },
		});
		view.add(new TextRenderable(ctx, {
			id: panel.id + "-equation", content, width: columns, height: lines.length,
			fg: colors.textBright, wrapMode: "none", selectable: true, flexShrink: 0,
		}));
		const source = new TextRenderable(ctx, {
			id: panel.id + "-source", content: block.text, fg: colors.muted,
			wrapMode: "word", selectable: true, flexShrink: 0, visible: false,
		});
		const toggle = new TextRenderable(ctx, {
			id: panel.id + "-toggle", content: "LaTeX equation · show source",
			fg: colors.cyan, wrapMode: "none", flexShrink: 0,
			onMouseDown(event) {
				event.preventDefault();
				event.stopPropagation();
				source.visible = !source.visible;
				view.visible = !source.visible;
				toggle.content = source.visible ? "LaTeX source · show equation" : "LaTeX equation · show source";
			},
		});
		panel.add(toggle);
		panel.add(view);
		panel.add(source);
		return panel;
	};
	return {
		...links,
		extensions: ["math"] as const,
		inlineHook,
		inlineHookFilter: [...links.inlineHookFilter, "$", "\\("],
		renderBlock,
	};
}
