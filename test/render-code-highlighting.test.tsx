import { expect, test } from "bun:test";
import { getTreeSitterClient } from "@opentui/core";
import { createSignal } from "solid-js";
import { MessageView } from "../src/ui/message.tsx";
import { createThemeController, effectiveTheme, getMarkdownStyle } from "../src/ui/theme.ts";
import type { AssistantItem } from "../src/types.ts";
import { mount } from "./render-helpers/mount.tsx";
import { useRenderTestEnv } from "./render-helpers/test-env.ts";

useRenderTestEnv();

test("local code grammars and common aliases produce semantic captures", async () => {
  const cases = [
    ["json", '{"name":"PiTTy","count":42,"ready":true}', "property", '"name"'],
    ["jsonc", '{"name":true}', "constant.builtin", "true"],
    ["python3", "def greet():\n return 42", "function", "greet"],
    ["shell", 'echo "hello"', "string", '"hello"'],
    ["c", "int main() { return 0; }", "type", "int"],
    ["cpp", "int main() { return 0; }", "function", "main"],
    ["cuda", "int main() { return 0; }", "function", "main"],
    ["rust", "fn main() { let x = 1; }", "keyword", "fn"],
    ["go", "package main\nfunc main(){ println(42) }", "number", "42"],
    ["yaml", "name: hello\ncount: 2", "number", "2"],
    ["toml", 'name = "hello"', "property", "name"],
    ["html", '<div id="x">hi</div>', "type", "div"],
    ["css", "div { color: red; }", "property", "color"],
    ["java", "class Main { int x = 1; }", "type", "int"],
    ["lua", "local x = 1", "keyword", "local"],
    ["typescriptreact", "const x = <div />;", "keyword", "const"],
    ["zig", "const x = 1;", "number", "1"],
  ] as const;
  const client = getTreeSitterClient();
  for (const [language, source, group, token] of cases) {
    const result = await client.highlightOnce(source, language);
    expect(result.error).toBeUndefined();
    expect(result.highlights?.some(([start, end, name]) =>
      name === group && source.slice(start, end) === token)).toBe(true);
  }
}, 30_000);

const assistant = (text: string, status: AssistantItem["status"] = "done"): AssistantItem => ({
  kind: "assistant", id: "syntax-test", text, thinking: "", timestamp: 1, status,
});

test("streamed JSON fences render actual theme colors on completion without changing source", async () => {
  const source = ['```json', '{"name": "PiTTy", "count": 42, "ready": true}', '```'].join("\n");
  const [item, setItem] = createSignal(assistant(source, "streaming"));
  const setup = await mount(() => <MessageView item={item} showThinking toolExpanded={false}/>, 90, 22);
  try {
    expect(setup.captureCharFrame()).toContain('"name"');
    setItem(assistant(source));
    const expected = [
      ['"name"', "property"], ['"PiTTy"', "string"], ["42", "number"], ["true", "constant.builtin"],
    ] as const;
    const matches = () => {
      const spans = setup.captureSpans().lines.flatMap(line => line.spans);
      return expected.every(([token, group]) => {
        const color = getMarkdownStyle().getStyle(group)?.fg?.toInts().slice(0, 3).join(",");
        return spans.some(span => span.text.includes(token) && span.fg.toInts().slice(0, 3).join(",") === color);
      });
    };
    for (let i = 0; i < 100 && !matches(); i++) {
      await Bun.sleep(10);
      await setup.flush();
    }
    expect(matches()).toBe(true);
    expect(item().text).toBe(source);
    expect(setup.captureCharFrame()).not.toContain("```json");
  } finally { setup.renderer.destroy(); }
}, 30_000);

test("unknown and untagged fences remain readable", async () => {
  const source = ["```not-a-real-language", "keep unknown code", "```", "", "```", "keep plain code", "```"].join("\n");
  const setup = await mount(() => <MessageView item={assistant(source)} showThinking toolExpanded={false}/>, 90, 22);
  try {
    expect(setup.captureCharFrame()).toContain("keep unknown code");
    expect(setup.captureCharFrame()).toContain("keep plain code");
  } finally { setup.renderer.destroy(); }
});

test("a restored JSON block updates its colors when the theme changes", async () => {
  const controller = createThemeController();
  controller.apply(effectiveTheme("PiTTy Midnight"));
  const source = ['```json', '{"name": "PiTTy", "count": 42}', '```'].join("\n");
  const setup = await mount(() => <MessageView item={assistant(source)} showThinking toolExpanded={false}/>, 90, 22);
  try {
    const keyColor = () => setup.captureSpans().lines.flatMap(line => line.spans)
      .find(span => span.text.includes('"name"'))?.fg.toInts().slice(0, 3).join(",");
    const expected = () => getMarkdownStyle().getStyle("property")?.fg?.toInts().slice(0, 3).join(",");
    const waitForColor = async () => {
      for (let i = 0; i < 100 && keyColor() !== expected(); i++) {
        await Bun.sleep(10);
        await setup.flush();
      }
      expect(keyColor()).toBe(expected());
    };
    await waitForColor();
    const dark = keyColor();
    controller.apply(effectiveTheme("Solarized Light"));
    await setup.flush();
    await waitForColor();
    expect(keyColor()).not.toBe(dark);
  } finally {
    setup.renderer.destroy();
    controller.apply(effectiveTheme("PiTTy Midnight"));
  }
}, 30_000);
