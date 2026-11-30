/** Inline Mermaid diagrams for Markdown code fences. Runs locally, without a browser or shell. */
import {
	BoxRenderable, RGBA, ScrollBoxRenderable, StyledText, TextAttributes, TextRenderable, createMarkdownCodeBlockRenderer,
	type MarkdownCodeBlock, type MarkdownOptions, type MarkdownRenderable, type TextChunk,
} from "@opentui/core";
import { renderMermaidASCII } from "beautiful-mermaid";
import { contrastOn, diagramKind, render, resolveClassStyle, type MermaidArt, type Role } from "lovely-mermaid";
import { extensionWidgetText } from "./extension-widget-text.ts";
import { cleanTerminalText } from "./message-format.tsx";
import { colors } from "./theme.ts";

const MAX_SOURCE_LENGTH = 6_000;
const MAX_SOURCE_LINES = 100;
// Resource limits, not viewport limits. Oversized diagrams scroll instead of
// falling back to their source simply because the terminal is narrow.
const MAX_DIAGRAM_LENGTH = 100_000;
const MAX_DIAGRAM_ROWS = 1_000;
const MAX_DIAGRAM_COLUMNS = 2_000;
const MAX_VIEWPORT_ROWS = 60;

function viewportRows(terminalHeight: number): number {
	return Math.max(1, Math.min(MAX_VIEWPORT_ROWS, Math.floor(terminalHeight * 0.8)));
}

function styleArt(art: MermaidArt, colorMode: "none" | "truecolor"): StyledText {
	const chunks: TextChunk[] = [];
	const roleColors: Partial<Record<Role, string>> = {
		border: colors.cyan, text: colors.textBright, edge: colors.accent,
		edgeLabel: colors.muted, title: colors.textBright,
	};
	for (const [index, row] of art.styled.entries()) {
		if (index > 0) chunks.push({ __isChunk: true, text: "\n", attributes: 0 });
		for (const span of row) {
			const style = colorMode === "truecolor" ? resolveClassStyle(span.classes, art.classDefs) : null;
			const fg = colorMode === "truecolor"
				? (span.role === "border" ? style?.stroke ?? style?.color : style?.color)
					?? (style?.fill ? contrastOn(style.fill) : roleColors[span.role])
				: undefined;
			// Consume semantic spans directly; model-supplied links and terminal controls
			// never become escape sequences or executable callbacks.
			const text = cleanTerminalText(span.text).replace(/[\x80-\x9f]/g, "");
			if (text) chunks.push({
				__isChunk: true, text, attributes: style?.bold ? TextAttributes.BOLD : 0,
				...(fg ? { fg: RGBA.fromHex(fg) } : {}),
				...(style?.fill ? { bg: RGBA.fromHex(style.fill) } : {}),
			});
		}
	}
	return new StyledText(chunks);
}

function renderDiagram(source: string, colorMode: "none" | "truecolor"): { plain: string; styled: StyledText; warnings: string[] } | undefined {
	if (!source.trim() || source.length > MAX_SOURCE_LENGTH ||
		source.split("\n").length > MAX_SOURCE_LINES) return undefined;
	try {
		const safeSource = cleanTerminalText(source).replace(/[\x80-\x9f]/g, "");
		const art = render(safeSource);
		// Retain the old renderer for diagram types Lovely Mermaid does not support (e.g. XY charts).
		if (!art && diagramKind(safeSource)) return undefined;
		const styled = art ? styleArt(art, colorMode) : extensionWidgetText(renderMermaidASCII(
			safeSource,
			{ colorMode, paddingX: 2, paddingY: 1, boxBorderPadding: 1,
				theme: { fg: colors.textBright, border: colors.cyan, line: colors.muted,
					arrow: colors.accent, corner: colors.muted, junction: colors.cyan,
					accent: colors.accent, bg: colors.background },
			},
		).replace(/[ \t]+$/gm, "").trimEnd());
		const plain = styled.chunks.map((chunk) => chunk.text).join("");
		const lines = plain.split("\n");
		if (!plain.trim() || plain.length > MAX_DIAGRAM_LENGTH ||
			lines.length > MAX_DIAGRAM_ROWS ||
			lines.some((line) => Bun.stringWidth(line) > MAX_DIAGRAM_COLUMNS)) return undefined;
		return { plain, styled, warnings: art?.warnings ?? [] };
	} catch {
		// Show original Mermaid code for malformed or unsupported diagrams.
		return undefined;
	}
}

export function renderMermaidInTerminal(source: string): string | undefined {
	return renderDiagram(source, "none")?.plain;
}

/** Detect fenced Mermaid in a tool result without parsing unrelated tool logs as Markdown. */
export function containsMermaidFence(output: string): boolean {
	if (output.length > 200_000 || !/mermaid/i.test(output)) return false;
	return /(?:^|\n)[ \t]{0,3}(?:`{3,}|~{3,})mermaid(?:[ \t]+[^\n]*)?\r?\n/i.test(output);
}

/** Called by OpenTUI only when a completed Mermaid code block changes. */
export function createMermaidBlockRenderer(
	parent: () => MarkdownRenderable | undefined,
): NonNullable<MarkdownOptions["renderBlock"]> {
	return createMarkdownCodeBlockRenderer({
		mermaid: (block: MarkdownCodeBlock) => {
			if (!block.closed) return undefined;
			const markdown = parent();
			if (!markdown) return undefined;
			const rendered = renderDiagram(block.text, "truecolor");
			if (!rendered) return undefined;
			const ctx = markdown.ctx;
			const panel = new BoxRenderable(ctx, {
				id: `${markdown.id}-mermaid-${block.index}`,
				width: "100%", flexDirection: "column", flexShrink: 0,
				paddingLeft: 1, marginTop: 1, marginBottom: 1,
			});
			const lines = rendered.plain.split("\n");
			const rows = lines.length;
			const columns = Math.max(...lines.map((line) => Bun.stringWidth(line)));
			const viewport = new ScrollBoxRenderable(ctx, {
				id: `${panel.id}-scroll`, width: "100%",
				height: Math.min(rows, viewportRows(ctx.height)) + 1, flexShrink: 0,
				scrollX: true, scrollY: rows > viewportRows(ctx.height),
				focusable: false, viewportCulling: true,
				horizontalScrollbarOptions: { showArrows: true },
				verticalScrollbarOptions: { showArrows: false },
			});
			const diagram = new TextRenderable(ctx, {
				id: `${panel.id}-diagram`, content: rendered.styled, width: columns, height: rows,
				fg: colors.text, wrapMode: "none", selectable: true, flexShrink: 0,
			});
			// Resize in place instead of recreating the diagram and losing its scroll.
			const resize = (_width: number, height: number) => {
				const limit = viewportRows(height);
				viewport.height = Math.min(rows, limit) + 1;
				viewport.scrollY = rows > limit;
			};
			ctx.on("resize", resize);
			viewport.once("destroyed", () => ctx.off("resize", resize));
			viewport.add(diagram);
			const source = new TextRenderable(ctx, {
				id: `${panel.id}-source`, content: cleanTerminalText(block.text),
				fg: colors.muted, wrapMode: "word", selectable: true,
				flexShrink: 0, visible: false,
			});
			const label = new TextRenderable(ctx, {
				id: `${panel.id}-toggle`, content: "Mermaid diagram · show source",
				fg: colors.cyan, wrapMode: "none", flexShrink: 0,
				onMouseDown(event) {
					event.preventDefault();
					event.stopPropagation();
					const showingSource = !source.visible;
					source.visible = showingSource;
					viewport.visible = !showingSource;
					label.content = showingSource
						? "Mermaid source · show diagram" : "Mermaid diagram · show source";
				},
			});
			panel.add(label);
			if (rendered.warnings.length) panel.add(new TextRenderable(ctx, {
				id: `${panel.id}-warnings`,
				content: "Mermaid warning: " + cleanTerminalText(rendered.warnings.join(" · ")).slice(0, 500),
				fg: colors.yellow, wrapMode: "word", flexShrink: 0,
			}));
			panel.add(viewport);
			panel.add(source);
			return panel;
		},
	})!;
}
