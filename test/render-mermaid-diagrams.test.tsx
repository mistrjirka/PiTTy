import { expect, test } from "bun:test";
import { RGBA, ScrollBoxRenderable } from "@opentui/core";
import { createSignal } from "solid-js";
import { MessageView } from "../src/ui/message.tsx";
import { colors } from "../src/ui/theme.ts";
import { renderMermaidInTerminal } from "../src/ui/mermaid-renderer.ts";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";
import type { AssistantItem } from "../src/types.ts";

useRenderTestEnv();

const assistant = (text: string): AssistantItem => ({
	kind: "assistant", id: "mermaid-test", text, thinking: "",
	timestamp: 1, status: "done",
});

test("Mermaid rendering produces readable Unicode diagrams without ANSI", () => {
	const diagram = renderMermaidInTerminal("graph LR\nA[Start] --> B[Done]");
	expect(diagram).toContain("Start");
	expect(diagram).toContain("Done");
	expect(diagram).toContain("▶");
	expect(diagram).not.toContain("\x1b");
	expect(renderMermaidInTerminal("")).toBeUndefined();
	expect(renderMermaidInTerminal("graph TD\n" + "A-->A\n".repeat(110))).toBeUndefined();
	expect(renderMermaidInTerminal("graph TD\n" + "x".repeat(6100))).toBeUndefined();
});

test("Mermaid preserves outgoing edges from END inside subgraphs", () => {
	const source = "flowchart TD\nsubgraph group\nA --> END[Turn ends]\nEND --> B\nend\nB --> C";
	const diagram = renderMermaidInTerminal(source);
	expect(diagram).toContain("Turn ends");
	expect(diagram).toContain("B");
	expect(diagram).toEqual(renderMermaidInTerminal(source.replaceAll("END", "TURN_END")));
});

test("Mermaid merges identical terminal return edges below their nodes", () => {
	const source = "flowchart TD\nM[Model] --> O{Output}\nO --> A[Topic] & B[Skill]\nA & B -->|result| M";
	const diagram = renderMermaidInTerminal(source);
	expect(diagram?.split("\n").at(-1)).toMatch(/└─+┴─+┘$/);
	expect(diagram?.match(/result/g)?.length).toBe(1);
});

test("Mermaid retains XY charts using the fallback renderer", () => {
	expect(renderMermaidInTerminal('xychart-beta\n title "Revenue"\n x-axis [A, B]\n y-axis "Units" 0 --> 10\n bar [3, 8]')).toContain("Revenue");
});

test("Mermaid renders author-defined node colors", async () => {
	const text = "```mermaid\ngraph LR\nA[Start]:::hot --> B[Done]\nclassDef hot fill:#dbeafe,stroke:#2563eb,color:#000\n```";
	const setup = await mount(() => <MessageView item={assistant(text)} showThinking toolExpanded={false} />, 80, 34);
	try {
		const spans = setup.captureSpans().lines.flatMap((line) => line.spans);
		const start = spans.find((part) => part.text.includes("Start"));
		expect(start?.fg.toInts().slice(0, 3)).toEqual([0, 0, 0]);
		expect(start?.bg.toInts().slice(0, 3)).toEqual([219, 234, 254]);
	} finally {
		setup.renderer.destroy();
	}
});

test("Mermaid visibly reports partial parses", async () => {
	const text = "```mermaid\ngraph TD\nA[Start --> B\n```";
	const setup = await mount(() => <MessageView item={assistant(text)} showThinking toolExpanded={false} />, 80, 34);
	try {
		expect(setup.captureCharFrame()).toContain("Mermaid warning:");
		expect(setup.captureCharFrame()).toContain("Start");
	} finally {
		setup.renderer.destroy();
	}
});

test("an assistant Mermaid fence renders inline, with clickable original source", async () => {
	const text = "Before diagram.\n\n```mermaid\ngraph LR\nA[Start] --> B[Done]\n```\n\nAfter diagram.";
	const setup = await mount(() => <MessageView item={assistant(text)} showThinking toolExpanded={false} />, 100, 34);
	try {
		await setup.flush();
		const frame = setup.captureCharFrame();
		expect(frame).toContain("Before diagram.");
		expect(frame).toContain("Mermaid diagram · show source");
		expect(frame).toContain("Start");
		expect(frame).toContain("Done");
		expect(frame).toContain("After diagram.");
		const toggle = setup.renderer.root.findDescendantById("mermaid-test-answer-markdown-mermaid-1-toggle");
		expect(toggle).toBeDefined();
		if (!toggle) return;
		await setup.mockMouse.click(toggle.x + 2, toggle.y);
		await setup.flush();
		const source = setup.captureCharFrame();
		expect(source).toContain("Mermaid source · show diagram");
		expect(source).toContain("graph LR");
		expect(source).toContain("A[Start] --> B[Done]");
	} finally {
		setup.renderer.destroy();
	}
});

test("expanded tool output renders Mermaid without changing other output text", async () => {
	const tool = {
		kind: "tool" as const,
		id: "mermaid-tool", toolCallId: "mermaid-tool-call", name: "bash",
		args: { command: "cat diagram.md" },
		output: "Diagram follows:\n\n```mermaid\ngraph LR\nA[One] --> B[Two]\n```",
		timestamp: 1, status: "done" as const, isError: false,
	};
	const setup = await mount(() => <MessageView item={tool}
		showThinking toolExpanded={true} />, 110, 34);
	try {
		await setup.flush();
		const frame = setup.captureCharFrame();
		expect(frame).toContain("Mermaid diagram · show source");
		expect(frame).toContain("One");
		expect(frame).toContain("Two");
		expect(frame).toContain("Diagram follows");
	} finally {
		setup.renderer.destroy();
	}
});

test("bad or unsupported Mermaid syntax preserves the original Markdown fence", async () => {
	const text = "```mermaid\nnotADiagram X\n```";
	const setup = await mount(() => <MessageView item={assistant(text)} showThinking toolExpanded={false} />, 100, 22);
	try {
		await setup.flush();
		const frame = setup.captureCharFrame();
		expect(frame).toContain("notADiagram X");
		expect(frame).not.toContain("Mermaid diagram · show source");
	} finally {
		setup.renderer.destroy();
	}
});

test("wide Mermaid diagrams have an interactive horizontal scrollbar", async () => {
	const diagram = "graph LR\nA[Start] --> B[First step] --> C[Second step] --> D[Third step] --> E[Fourth step] --> F[Fifth step] --> G[End marker]";
	expect(renderMermaidInTerminal(diagram)).toContain("End marker");
	const setup = await mount(() => <MessageView item={assistant(
		"```mermaid\n" + diagram + "\n```",
	)} showThinking toolExpanded={false} />, 80, 34);
	try {
		const scroll = setup.renderer.root.findDescendantById(
			"mermaid-test-answer-markdown-mermaid-0-scroll",
		) as ScrollBoxRenderable;
		expect(scroll).toBeInstanceOf(ScrollBoxRenderable);
		expect(scroll.scrollWidth).toBeGreaterThan(scroll.viewport.width);
		expect(scroll.horizontalScrollBar.visible).toBe(true);
		expect(scroll.verticalScrollBar.visible).toBe(false);
		expect(setup.captureCharFrame()).not.toContain("End marker");
		const bar = scroll.horizontalScrollBar;
		await setup.mockMouse.click(bar.screenX + bar.width - 1, bar.screenY);
		await setup.flush();
		expect(scroll.scrollLeft).toBeGreaterThan(0);
		scroll.scrollTo({ x: Infinity, y: 0 });
		await setup.flush();
		expect(setup.captureCharFrame()).toContain("End marker");
	} finally {
		setup.renderer.destroy();
	}
});

test("tall Mermaid diagrams scroll vertically instead of falling back to source", async () => {
	const diagram = "sequenceDiagram\nparticipant A\nparticipant B\n" +
		Array.from({ length: 34 }, (_, i) => "A->>B: Node " + i).join("\n");
	expect(renderMermaidInTerminal(diagram)!.split("\n").length).toBeGreaterThan(75);
	const setup = await mount(() => <MessageView item={assistant(
		"```mermaid\n" + diagram + "\n```",
	)} showThinking toolExpanded={false} />, 80, 45);
	try {
		const scroll = setup.renderer.root.findDescendantById(
			"mermaid-test-answer-markdown-mermaid-0-scroll",
		) as ScrollBoxRenderable;
		expect(scroll).toBeInstanceOf(ScrollBoxRenderable);
		expect(scroll.scrollHeight).toBeGreaterThan(scroll.viewport.height);
		expect(scroll.verticalScrollBar.visible).toBe(true);
		expect(scroll.horizontalScrollBar.visible).toBe(false);
		expect(setup.captureCharFrame()).toContain("Node 0");
		scroll.scrollTo({ x: 0, y: Infinity });
		await setup.flush();
		expect(setup.captureCharFrame()).toContain("Node 33");
	} finally {
		setup.renderer.destroy();
	}
});

test("completed Mermaid scroll survives periodic message refresh", async () => {
	const diagram = "sequenceDiagram\nparticipant A\nparticipant B\n" +
		Array.from({ length: 34 }, (_, i) => "A->>B: Node " + i).join("\n");
	const [item, setItem] = createSignal(assistant("```mermaid\n" + diagram + "\n```"));
	const setup = await mount(() => <MessageView item={item} showThinking toolExpanded={false} />, 80, 45);
	try {
		const findScroll = () => setup.renderer.root.findDescendantById(
			"mermaid-test-answer-markdown-mermaid-0-scroll",
		) as ScrollBoxRenderable;
		const scroll = findScroll();
		scroll.scrollTo({ x: 0, y: 35 });
		await setup.flush();
		expect(scroll.scrollTop).toBe(35);
		for (let i = 0; i < 3; i++) {
			setItem((previous) => ({ ...previous }));
			await setup.flush();
			await setup.flush();
			expect(findScroll()).toBe(scroll);
			expect(findScroll().scrollTop).toBe(35);
		}
	} finally {
		setup.renderer.destroy();
	}
});

test("Mermaid roles use the active theme colors", async () => {
	const text = "```mermaid\ngraph LR\nA[Start] --> B[Done]\n```";
	const setup = await mount(() => <MessageView item={assistant(text)} showThinking toolExpanded={false} />, 80, 34);
	try {
		const spans = setup.captureSpans().lines.flatMap((line) => line.spans);
		const checkColor = (glyph: string, color: string) => {
			const span = spans.find((part) => part.text.includes(glyph));
			expect(span?.fg.toInts().slice(0, 3)).toEqual(RGBA.fromHex(color).toInts().slice(0, 3));
		};
		checkColor("Start", colors.textBright);
		checkColor("┌", colors.cyan);
		checkColor("▶", colors.accent);
	} finally {
		setup.renderer.destroy();
	}
});

test("Mermaid uses more vertical space on tall terminals and resizes in place", async () => {
	const diagram = "sequenceDiagram\nparticipant A\nparticipant B\n" +
		Array.from({ length: 34 }, (_, i) => "A->>B: Node " + i).join("\n");
	const setup = await mount(() => <MessageView item={assistant(
		"```mermaid\n" + diagram + "\n```",
	)} showThinking toolExpanded={false} />, 80, 80);
	try {
		const scroll = setup.renderer.root.findDescendantById(
			"mermaid-test-answer-markdown-mermaid-0-scroll",
		) as ScrollBoxRenderable;
		expect(scroll.viewport.height).toBeGreaterThan(50);
		scroll.scrollTo({ x: 0, y: 20 });
		await setup.flush();
		setup.resize(80, 45);
		await setup.flush();
		expect(setup.renderer.root.findDescendantById(scroll.id)).toBe(scroll);
		expect(scroll.viewport.height).toBeGreaterThan(30);
		expect(scroll.viewport.height).toBeLessThan(45);
		expect(scroll.scrollTop).toBe(20);
	} finally {
		setup.renderer.destroy();
	}
});
