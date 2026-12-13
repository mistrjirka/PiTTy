import { expect, test } from "bun:test";
import { createSignal } from "solid-js";
import { MessageView } from "../src/ui/message.tsx";
import { renderMathInTerminal } from "../src/ui/math-layout.ts";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";
import type { AssistantItem } from "../src/types.ts";

useRenderTestEnv();
const assistant = (text: string, status: AssistantItem["status"] = "done"): AssistantItem => ({
	kind: "assistant", id: "math-test", text, thinking: "", timestamp: 1, status,
});

test("inline LaTeX renders symbols, scripts, fractions and preserves grouped bases", () => {
	expect(renderMathInTerminal(String.raw`E=mc^2`, "inline")).toBe("E = mc²");
	expect(renderMathInTerminal(String.raw`\alpha+\beta\leq\gamma`, "inline")).toBe("α + β ≤ γ");
	expect(renderMathInTerminal(String.raw`x_i^2`, "inline")).toBe("xᵢ²");
	expect(renderMathInTerminal(String.raw`\frac{a+b}{c+d}`, "inline")).toBe("(a + b)/(c + d)");
	expect(renderMathInTerminal(String.raw`{a+b}^2`, "inline")).toBe("(a + b)²");
	expect(renderMathInTerminal(String.raw`x^{y^2}`, "inline")).toBe("x^(y²)");
	expect(renderMathInTerminal(String.raw`\mathbb R`, "inline")).toBe("ℝ");
});
test("display LaTeX typesets stacked fractions, limits, roots and matrices", () => {
	expect(renderMathInTerminal(String.raw`\frac{a+b}{c}`, "display")).toBe(" a + b\n───────\n   c");
	expect(renderMathInTerminal(String.raw`\sum_{i=1}^{n} x_i^2`, "display")).toContain("∑");
	expect(renderMathInTerminal(String.raw`\int_0^\infty e^{-x^2}\,dx`, "display")).toContain("∞");
	expect(renderMathInTerminal(String.raw`\sqrt[3]{x^2+1}`, "display")).toContain("√");
	expect(renderMathInTerminal(String.raw`\begin{bmatrix}a&b\\c&d\end{bmatrix}`, "display")).toBe("⎡a  b⎤\n⎣c  d⎦");
	expect(renderMathInTerminal(String.raw`\begin{aligned}x&=y^2\\z&=\frac12\end{aligned}`, "display")).toContain("───");
});
test("invalid, unsafe and oversized formulas are left unrendered", () => {
	for (const source of [String.raw`\frac{a}`, String.raw`\unknowncommand{a}`, String.raw`\href{https://example.com}{a}`,
		String.raw`\htmlClass{bad}{x}`, String.raw`\def\x{\x}\x`, "x".repeat(4097), "\x1b[31m", String.raw`\cancel{x}`])
		expect(renderMathInTerminal(source, "display")).toBeUndefined();
});
test("assistant Markdown renders inline and display math, with source toggle and literal code", async () => {
	const text = [
		String.raw`Inline $E=mc^2$ and \(\alpha+\beta\).`,
		"", "$$", String.raw`\frac{a+b}{c}`, "$$", "",
		String.raw`\[`, String.raw`\begin{bmatrix}a&b\\c&d\end{bmatrix}`, String.raw`\]`, "",
		"Inline code: `$x^2$`.", "", "```bash", "echo '$x^2'", "```", "",
		"Price: $5 and $10.", "", "After equations."
	].join("\n");
	const setup = await mount(() => <MessageView item={assistant(text)} showThinking toolExpanded={false}/>, 100, 60);
	try {
		await setup.flush();
		const frame = setup.captureCharFrame();
		expect(frame).toContain("E = mc²");
		expect(frame).toContain("α + β");
		expect(frame).toContain("───────");
		expect(frame).toContain("⎡a  b⎤");
		expect(frame).toContain("$x^2$");
		expect(frame).toContain("$5 and $10");
		expect(frame).toContain("After equations.");
		const toggle = setup.renderer.root.findDescendantById("math-test-answer-markdown-math-1-toggle");
		expect(toggle).toBeDefined();
		if (!toggle) return;
		await setup.mockMouse.click(toggle.x + 2, toggle.y);
		await setup.flush();
		expect(setup.captureCharFrame()).toContain(String.raw`\frac{a+b}{c}`);
		await setup.mockMouse.click(toggle.x + 2, toggle.y);
		await setup.flush();
		expect(setup.captureCharFrame()).toContain("───────");
	} finally { setup.renderer.destroy(); }
});
test("math renders only after streaming completes and keeps the original message", async () => {
	const text = String.raw`Energy: $E=mc^2$.`;
	const [item, setItem] = createSignal(assistant(text, "streaming"));
	const setup = await mount(() => <MessageView item={item} showThinking toolExpanded={false}/>, 80, 20);
	try {
		expect(setup.captureCharFrame()).toContain("$E=mc^2$");
		setItem(assistant(text));
		await setup.flush();
		expect(setup.captureCharFrame()).toContain("E = mc²");
		expect(item().text).toBe(text);
	} finally { setup.renderer.destroy(); }
});

test("same-line math delimiters, fenced math, inline math in a table and malformed input", async () => {
	const text = [
		String.raw`$$\frac{p}{q}$$`, "", String.raw`\[x^2+y^2=r^2\]`, "",
		"```math", String.raw`\sum_{k=1}^n k`, "```", "",
		"| Name | Equation |", "| --- | --- |", "| Circle | $A=\\pi r^2$ |", "",
		String.raw`Broken $\unrecognized{x}$.`, "", "Last paragraph.",
	].join("\n");
	const setup = await mount(() => <MessageView item={assistant(text)} showThinking toolExpanded={false}/>, 100, 60);
	try {
		await setup.flush();
		const frame = setup.captureCharFrame();
		expect(frame.match(/LaTeX equation · show source/g)).toHaveLength(3);
		expect(frame).toContain("───");
		expect(frame).toContain("∑");
		expect(frame).toContain("A = πr²");
		expect(frame).toContain(String.raw`\unrecognized{x}`);
		expect(frame).toContain("Last paragraph.");
	} finally { setup.renderer.destroy(); }
});

test("long display equations retain all cells and allow horizontal scrolling", async () => {
	const formula = Array.from({length: 35}, (_, i) => "x_{" + i + "}").join("+");
	const text = "$$\n" + formula + "\n$$";
	const setup = await mount(() => <MessageView item={assistant(text)} showThinking toolExpanded={false}/>, 50, 25);
	try {
		await setup.flush();
		const panel = setup.renderer.root.findDescendantById("math-test-answer-markdown-math-0");
		expect(panel).toBeDefined();
		if (!panel) return;
		const equation = setup.renderer.root.findDescendantById(panel.id + "-equation");
		const scroll = setup.renderer.root.findDescendantById(panel.id + "-scroll") as import("@opentui/core").ScrollBoxRenderable;
		expect(equation?.width).toBeGreaterThan(scroll.viewport.width);
		expect(scroll.scrollWidth).toBeGreaterThan(scroll.viewport.width);
		scroll.scrollTo({x: scroll.scrollWidth, y: 0});
		await setup.flush();
		expect(scroll.scrollLeft).toBeGreaterThan(0);
		expect(setup.captureCharFrame()).toContain("34");
	} finally { setup.renderer.destroy(); }
});
