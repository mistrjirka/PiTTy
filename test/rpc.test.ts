import { afterEach, describe, expect, test } from "bun:test";
import * as path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import { DEFAULT_REQUEST_TIMEOUT_MS, PiRpcClient, PiRpcTimeoutError } from "../src/rpc/pi-rpc-client.ts";
import type { PiEvent } from "../src/types.ts";
import { createTabRuntime } from "../src/tabs/runtime.ts";

const clients: PiRpcClient[] = [];
async function rejectionMessage(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
afterEach(async () => {
  for (const client of clients.splice(0)) await client.stop();
});

describe("PiRpcClient", () => {
  test("defaults ordinary RPC requests to a 60 second ceiling", () => {
    expect(DEFAULT_REQUEST_TIMEOUT_MS).toBe(60_000);
  });

  test("starts Pi RPC, reads state, and forwards stream events", async () => {
    const client = new PiRpcClient({ cwd: process.cwd(), executable: path.resolve("scripts/mock-pi-rpc.mjs") });
    clients.push(client);
    const events: PiEvent[] = [];
    let stopListening = () => {};
    const settled = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timed out waiting for mock agent_settled event.")), 5_000);
      stopListening = client.onEvent((event) => {
        events.push(event);
        if (event.type === "agent_settled") {
          clearTimeout(timer);
          resolve();
        }
      });
    });
    await client.start();
    const state = await client.getState();
    expect(state.sessionName).toBe("Mock Pi Session");
    const messages = await client.getMessages();
    expect(messages).toHaveLength(2);
    await client.prompt("hello");
    await settled;
    stopListening();
    expect(events.some((event) => event.type === "agent_start")).toBe(true);
    expect(events.some((event) => event.type === "message_end")).toBe(true);
    expect(events.some((event) => event.type === "agent_settled")).toBe(true);
  });

  test("parses multi-megabyte tool results across many stdout chunks without duplicating events", () => {
    const client = new PiRpcClient({ cwd: process.cwd() });
    const events: PiEvent[] = [];
    client.onEvent((event) => events.push(event));
    const payload = "X".repeat(2 * 1024 * 1024);
    const line = JSON.stringify({
      type: "tool_execution_end",
      toolCallId: "large-read",
      toolName: "read",
      result: { content: [{ type: "text", text: payload }] },
      isError: false,
    });
    const stream = line + "\n" + JSON.stringify({ type: "agent_settled" }) + "\n";
    const feed = client as unknown as { consumeStdout(chunk: string): void };
    for (let offset = 0; offset < stream.length; offset += 4096)
      feed.consumeStdout(stream.slice(offset, offset + 4096));
    expect(events).toHaveLength(2);
    expect((events[0] as Record<string, any>).result.content[0].text).toBe(payload);
    expect(events[1]?.type).toBe("agent_settled");
  });

  test("passes the stdout read time to event listeners", async () => {
    const client = new PiRpcClient({ cwd: process.cwd(), executable: path.resolve("scripts/mock-pi-rpc.mjs") });
    clients.push(client);
    const receivedAt: unknown[] = [];
    let before = 0;
    const settled = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timed out waiting for mock agent_settled event.")), 5_000);
      client.onEvent((event, at) => {
        receivedAt.push(at);
        if (event.type === "agent_settled") {
          clearTimeout(timer);
          resolve();
        }
      });
    });
    await client.start();
    before = Date.now();
    await client.prompt("hello");
    await settled;
    expect(receivedAt.length).toBeGreaterThan(0);
    for (const at of receivedAt) {
      expect(typeof at).toBe("number");
      expect(at as number).toBeGreaterThanOrEqual(before);
    }
  });

  test("pauses a pending prompt timeout during automatic compaction", async () => {
    const client = new PiRpcClient({
      cwd: process.cwd(),
      executable: path.resolve("scripts/mock-pi-rpc.mjs"),
      requestTimeoutMs: 20,
      env: { MOCK_PROMPT_COMPACTION_DELAY_MS: "60" },
    });
    clients.push(client);
    await client.start();
    await expect(client.prompt("compacting prompt")).resolves.toBeUndefined();
  });

  test("restores the prompt timeout after automatic compaction", async () => {
    const client = new PiRpcClient({
      cwd: process.cwd(),
      executable: path.resolve("scripts/mock-pi-rpc.mjs"),
      requestTimeoutMs: 20,
      env: {
        MOCK_PROMPT_COMPACTION_DELAY_MS: "40",
        MOCK_DROP_PROMPT_AFTER_COMPACTION: "1",
      },
    });
    clients.push(client);
    await client.start();
    await expect(client.prompt("missing acknowledgement")).rejects.toThrow(
      "Timed out waiting for Pi response to prompt.",
    );
  });

  test("uses a startup-only timeout without changing ordinary requests", async () => {
    const client = new PiRpcClient({
      cwd: process.cwd(),
      executable: path.resolve("scripts/mock-pi-rpc.mjs"),
      requestTimeoutMs: 20,
      env: { MOCK_STARTUP_DELAY_MS: "220" },
    });
    clients.push(client);
    await client.start();
    await expect(client.getState()).rejects.toBeInstanceOf(PiRpcTimeoutError);
    // The override must outlive the mock response, even under CI runner scheduling delays.
    await expect(client.getState(1_500)).resolves.toMatchObject({
      sessionName: "Mock Pi Session",
    });
  });

  test("applies model, thinking, and session name mutations immediately", async () => {
    const client = new PiRpcClient({ cwd: process.cwd(), executable: path.resolve("scripts/mock-pi-rpc.mjs") });
    clients.push(client);
    await client.start();
    await client.setModel("anthropic", "claude-test");
    expect((await client.getState()).model?.provider).toBe("anthropic");
    expect((await client.getState()).model?.id).toBe("claude-test");
    expect(await rejectionMessage(client.setModel("anthropic", "failed"))).toContain("Model unavailable");
    await client.setThinkingLevel("minimal");
    expect((await client.getState()).thinkingLevel).toBe("minimal");
    expect(await rejectionMessage(client.setThinkingLevel("xhigh"))).toContain("Thinking level unavailable");
    await client.setSessionName("Renamed");
    expect((await client.getState()).sessionName).toBe("Renamed");
    expect(await rejectionMessage(client.setSessionName("failed"))).toContain("Rename rejected");
  });

  test("restarts the same client with the authoritative session and keeps listeners", async () => {
    const client = new PiRpcClient({ cwd: process.cwd(), executable: path.resolve("scripts/mock-pi-rpc.mjs"), args: ["--continue", "--session", "/tmp/stale.jsonl", "--session-id", "stale-id", "--verbose"] });
    clients.push(client);
    const events: PiEvent[] = [];
    let stopped = 0;
    client.on("stopped", () => { stopped++; });
    const stopListening = client.onEvent((event) => events.push(event));
    await client.start();
    await client.restart("/tmp/current.jsonl");
    expect(stopped).toBe(1);
    expect((await client.getState()).sessionFile).toBe("/tmp/current.jsonl");
    await client.prompt("after restart");
    await new Promise((resolve) => setTimeout(resolve, 100));
    stopListening();
    expect(events.some((event) => event.type === "agent_settled")).toBe(true);
  });

  test("keeps a doppelclaude account switch across a restart", async () => {
    const client = new PiRpcClient({ cwd: process.cwd(), executable: path.resolve("scripts/mock-pi-rpc.mjs"), env: { CLAUDE_CONFIG_DIR: "/profiles/home" } });
    clients.push(client);
    const childConfigDir = async () => {
      const probe = client as unknown as { request(command: { type: string }): Promise<{ data: { claudeConfigDir: string | null } }> };
      return (await probe.request({ type: "mock_get_environment" })).data.claudeConfigDir;
    };
    await client.start();
    await client.prompt("/claude-account /profiles/work");
    expect(client.getClaudeConfigDir()).toBe("/profiles/work");
    await client.restart("/tmp/current.jsonl");
    expect(await childConfigDir()).toBe("/profiles/work");
    // ~/.claude is Claude Code's default only while CLAUDE_CONFIG_DIR is unset.
    await client.prompt("/claude-account default");
    await client.restart("/tmp/current.jsonl");
    expect(await childConfigDir()).toBeNull();
  });

  for (const failureDelayMs of [0, 350]) {
    test(`reports restart failure while allowing explicit recovery (${failureDelayMs} ms failure delay)`, async () => {
      const directory = await mkdtemp(path.join(os.tmpdir(), "pitty-rpc-restart-"));
      const failureFile = path.join(directory, "started");
      const client = new PiRpcClient({
        cwd: process.cwd(), executable: path.resolve("scripts/mock-pi-rpc.mjs"),
        env: { MOCK_RESTART_FAILURE_FILE: failureFile, MOCK_RESTART_FAILURE_DELAY_MS: String(failureDelayMs) },
      });
      clients.push(client);
      try {
        const runtime = createTabRuntime({ id: "restart", cwd: process.cwd(), client });
        await client.start();
        // start() only spawns the process. Wait for the first child to create
        // its failure marker before restarting it, including on slow CI hosts.
        await client.getState();
        runtime.extensionWidgets?.set("old process", { key: "old process", lines: ["stale"], placement: "aboveEditor" });
        let widgetsAtStop: number | undefined;
        client.on("stopped", () => { widgetsAtStop = runtime.extensionWidgets?.size; });
        await expect(client.restart("/tmp/current-session.jsonl")).rejects.toThrow("Pi exited during startup");
        expect(widgetsAtStop).toBe(0);
        expect(runtime.extensionWidgets?.size).toBe(0);
        expect(client.getProcessPid()).toBeUndefined();
        await rm(failureFile);
        await client.restart("/tmp/current-session.jsonl");
        expect((await client.getState()).sessionFile).toBe("/tmp/current-session.jsonl");
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    });
  }

  test("switches sessions and reports Pi cancellation", async () => {
    const client = new PiRpcClient({ cwd: process.cwd(), executable: path.resolve("scripts/mock-pi-rpc.mjs") });
    clients.push(client);
    await client.start();
    expect(await client.switchSession("/tmp/next-session.jsonl")).toEqual({ cancelled: false });
    expect((await client.getState()).sessionFile).toBe("/tmp/next-session.jsonl");
    expect(await client.switchSession("cancel")).toEqual({ cancelled: true });
    expect((await client.getState()).sessionFile).toBe("/tmp/next-session.jsonl");
    expect(await rejectionMessage(client.switchSession("unsupported"))).toContain("Unknown command: switch_session");
    expect(await rejectionMessage(client.switchSession("failed"))).toContain("Session file not found");
  });
});
