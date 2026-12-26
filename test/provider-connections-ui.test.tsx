import { afterEach, describe, expect, test } from "bun:test";
import { testRender } from "@opentui/solid";
import type { TestRendererSetup } from "@opentui/core/testing";
import { ProviderConnections } from "../src/ui/provider-connections.tsx";
import type { ProviderConnectionService } from "../src/integrations/provider-connections.ts";

const running: TestRendererSetup[] = [];
afterEach(() => { for (const item of running.splice(0)) item.renderer.destroy(); });

describe("provider sign-in screen", () => {
  test("shows subscriptions, keys, status, and the Claude Code command", async () => {
    const service = {
      list: async () => [
        { id: "openai-codex", name: "OpenAI Codex (ChatGPT plan)", methods: ["oauth"], status: "not-configured", stored: false },
        { id: "claude-code", name: "Claude Code (subscription)", methods: [], status: "external", stored: false },
        { id: "opencode-go", name: "OpenCode Go", methods: ["api_key"], status: "configured", stored: true },
      ],
    } as unknown as ProviderConnectionService;
    const item = await testRender(() => (
      <ProviderConnections service={service} onBack={() => {}} onUpdated={async () => {}} />
    ), { width: 100, height: 32 });
    running.push(item);
    await item.flush();
    const screen = item.captureCharFrame();
    expect(screen).toContain("Provider connections");
    expect(screen).toContain("OpenAI Codex");
    expect(screen).toContain("Claude Code");
    expect(screen).toContain("claude auth login");
    expect(screen).toContain("OpenCode Go");
    expect(screen).toContain("API key");
    expect(screen).toContain("Connected");
  });
});

test("Codex opens once, retries and copies the intact link on a small terminal", async () => {
  const url = "https://auth.openai.com/oauth/authorize?test=" + "a".repeat(450) + "&flag=abc%2F123";
  const opens: string[] = [], copies: string[] = [];
  const service = {
    list: async () => [{ id: "openai-codex", name: "OpenAI Codex", methods: ["oauth"], status: "not-configured", stored: false }],
    login: async (_id: string, _method: string, flow: import("@earendil-works/pi-ai").AuthInteraction) => {
      await flow.prompt({ type: "select", message: "Select login", options: [{ id: "browser", label: "Browser login" }] });
      flow.notify({ type: "auth_url", url });
      await flow.prompt({ type: "manual_code", message: "Enter code" });
    },
  } as unknown as ProviderConnectionService;
  const item = await testRender(() => (
    <ProviderConnections service={service} onBack={() => {}} onUpdated={async () => {}}
      openLink={async link => { opens.push(link); if (opens.length === 1) throw Error("failed"); }}
      copyLink={async link => { copies.push(link); return "Sign-in link copied."; }} />
  ), { width: 74, height: 23 });
  running.push(item);
  const click = async (target: string) => {
    await item.flush();
    const lines = item.captureCharFrame().split("\n");
    const y = lines.findIndex(line => line.includes(target));
    if (y < 0) throw Error("Missing " + target + "\n" + lines.join("\n"));
    await item.mockMouse.click(lines[y]!.indexOf(target), y);
    await item.flush();
  };
  await click("Sign in");
  await click("Browser login");
  expect(opens).toEqual([url]);
  expect(item.captureCharFrame()).toContain("Browser failed");
  expect(item.captureCharFrame()).not.toContain("auth.openai.com");
  item.mockInput.pressKey("F2");
  await item.flush();
  expect(opens).toEqual([url, url]);
  item.mockInput.pressKey("F3");
  await item.flush();
  expect(copies).toEqual([url]);
  expect(item.captureCharFrame()).toContain("Sign-in link copied");
  await click("F3 Copy link");
  expect(copies).toEqual([url, url]);
  await click("Cancel sign-in");
  item.mockInput.pressKey("F3");
  await item.flush();
  expect(copies).toHaveLength(2);
  expect(item.captureCharFrame()).not.toContain("F3 Copy link");
});
