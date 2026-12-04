/** Runs the bundled agent and Python tool against an offline provider. */
import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PiRpcClient } from "../src/rpc/pi-rpc-client.ts";
import type { PiEvent, RpcCommand } from "../src/types.ts";

const executable = process.env.PITTY_TEST_MANAGED_RUNTIME;
const integrationTest = executable ? test : test.skip;
type Message = {
  role: string; toolCallId?: string; stopReason?: string; errorMessage?: string;
  content: string | Array<{ type: string; text?: string }>;
  nestedCalls?: { calls: Array<{ id: string; name: string; status: string; arguments?: Record<string, unknown> }> };
};
class FixtureClient extends PiRpcClient {
  async rpc(command: RpcCommand): Promise<unknown> {
    return this.data(await this.request(command));
  }
}
function text(message: Message): string {
  return typeof message.content === "string" ? message.content
    : message.content.filter((part) => part.type === "text").map((part) => part.text ?? "").join("\n");
}
async function waitFor(check: () => boolean | Promise<boolean>, label: string): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error("Timed out waiting for " + label);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
async function fixture(options: { code?: boolean } = {}) {
  if (!executable || !existsSync(executable)) throw new Error("PITTY_TEST_MANAGED_RUNTIME must exist.");
  const directory = await mkdtemp(path.join(os.tmpdir(), "pitty-immediate-steering-"));
  const agentDirectory = path.join(directory, "agent");
  await mkdir(agentDirectory);
  await writeFile(path.join(agentDirectory, "settings.json"), JSON.stringify({
    defaultProvider: "pitty-steering-fixture", defaultModel: "fixture", defaultThinkingLevel: "off",
    packages: [], compaction: { enabled: false }, retry: { enabled: false },
  }));
  const runtime = path.dirname(path.dirname(executable));
  const ai = pathToFileURL(path.join(runtime, "node_modules", "@earendil-works", "pi-ai", "dist", "compat.js")).href;
  const typebox = pathToFileURL(createRequire(path.join(runtime, "package.json")).resolve("typebox")).href;
  const provider = path.join(directory, "provider.mjs");
  await writeFile(provider, (await readFile(path.join(import.meta.dir, "fixtures", "managed-steering-extension.mjs"), "utf8"))
    .replace('"@earendil-works/pi-ai/compat"', JSON.stringify(ai)).replace('"typebox"', JSON.stringify(typebox)));
  const codeExtension = path.join(path.dirname(runtime), "pi-code-tool", "dist", "pi", "extension.js");
  const client = new FixtureClient({
    cwd: directory, executable,
    args: ["--no-extensions", "--no-skills", "--no-prompt-templates",
      "--tools", options.code ? "code,read,write" : "read",
      "--extension", provider, ...(options.code ? ["--extension", codeExtension] : []),
      "--provider", "pitty-steering-fixture", "--model", "fixture"],
    env: { PI_CODING_AGENT_DIR: agentDirectory, PI_OFFLINE: "1", PITTY_DISABLE_FORK_CODE_TOOL: "1",
      PITTY_STEERING_FIXTURE_DIR: directory, XDG_STATE_HOME: path.join(directory, "state") },
    requestTimeoutMs: 10_000,
  });
  const events: PiEvent[] = [];
  client.onEvent((event) => events.push(event));
  const cleanup = async () => { await client.stop(); await rm(directory, { recursive: true, force: true }); };
  try { await client.start(); await client.getState(); } catch (error) { await cleanup(); throw error; }
  return {
    client, directory, events, cleanup,
    hold: (name: string) => writeFile(path.join(directory, "hold-" + name), ""),
    release: (name: string) => rm(path.join(directory, "hold-" + name), { force: true }),
    marker: (name: string) => existsSync(path.join(directory, name)),
    started: (name: string) => waitFor(() => existsSync(path.join(directory, name + "-started")), name),
    settled: () => waitFor(async () => !(await client.getState()).isStreaming, "agent completion"),
    async messages() { return (await client.rpc({ type: "get_messages" }) as { messages: Message[] }).messages; },
  };
}

integrationTest("accepted steering preserves a held model response and delivers queued input exactly once", async () => {
  const f = await fixture();
  try {
    await f.hold("request-1");
    await f.client.prompt("initial task", "steer", "initial");
    await f.started("request-1");
    await expect(f.client.rpc({ type: "prompt", message: "invalid", streamingBehavior: "steer", messageId: "" }))
      .rejects.toThrow("messageId");
    await f.client.prompt("handled input", "steer", "handled");
    await f.client.prompt("later follow-up", "followUp", "follow-up");
    await f.client.prompt("/steering-fixture-notify");
    await f.client.getState();
    expect(f.marker("request-1-aborted")).toBe(false);
    expect(f.marker("request-2-started")).toBe(false);

    const started = performance.now();
    await f.client.prompt("use the existing implementation", "steer", "correction");
    expect(f.marker("request-1-aborted")).toBe(false);
    expect(f.marker("request-2-started")).toBe(false);
    expect((await f.client.getQueue()).messages.map((item) => item.id)).toContain("correction");
    await f.release("request-1");
    await f.started("request-2");
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(2_000);
    await f.settled();
    expect(f.marker("request-1-aborted")).toBe(false);
    expect(f.marker("hold-request-1")).toBe(false);
    const messages = await f.messages();
    expect(messages.filter((message) => message.role === "user").map(text))
      .toEqual(["initial task", "use the existing implementation", "later follow-up"]);
    expect((await f.client.getQueue()).messages).toEqual([]);
    expect(f.events.filter((event) => event.type === "agent_start")).toHaveLength(1);
    expect(f.events.filter((event) => event.type === "agent_end")).toHaveLength(1);
    expect(messages.filter((message) => message.role === "assistant" && message.stopReason === "error")).toEqual([]);
    console.log("Boundary steering offline latency: " + Math.round(elapsed) + " ms");
  } finally { await f.cleanup(); }
}, 30_000);

type CodeEnd = {
  type: "tool_execution_end";
  toolCallId: string;
  isError: boolean;
  result: {
    content: Array<{ type: "text"; text: string }>;
    details: {
      status: string;
      cell?: { id: string; status: string };
      output?: { id: string; bytes: number; storedBytes: number };
    };
  };
};
function codeResult(events: PiEvent[], id: string): CodeEnd {
  const result = events.find((event) => event.type === "tool_execution_end" && event.toolCallId === id);
  if (!result) throw new Error("Missing code completion: " + id);
  return result as CodeEnd;
}
async function nextCode(directory: string, id: string, args: Record<string, unknown>): Promise<void> {
  await writeFile(path.join(directory, "next-response.json"), JSON.stringify({
    stopReason: "toolUse", content: [{ type: "toolCall", id, name: "code", arguments: args }],
  }));
}

integrationTest("steering waits for complete Python output and attaches every correction in the next provider request", async () => {
  const f = await fixture({ code: true });
  try {
    await f.hold("tool-first");
    await nextCode(f.directory, "code-run", {
      code: 'counter: int = 40\nfirst = write("first", "written once")\nsecond = read("second")\ncounter += 1\nprint(first)\nprint(second)\nprint(counter)',
    });
    await f.client.prompt("run the script", "steer", "code-initial");
    await f.started("tool-first");
    const started = performance.now();
    await f.client.prompt("first queued correction", "steer", "code-correction-1");
    await f.client.prompt("second queued correction", "steer", "code-correction-2");
    expect(f.marker("request-2-started")).toBe(false);
    expect(f.marker("tool-first-completed")).toBe(false);
    expect(f.marker("tool-second-started")).toBe(false);
    expect((await f.client.getState()).isStreaming).toBe(true);
    expect((await f.client.getQueue()).messages.map(item => item.message)).toEqual([
      "first queued correction", "second queued correction",
    ]);

    await f.release("tool-first");
    await f.settled();
    expect(f.marker("request-1-aborted")).toBe(false);
    expect(f.marker("tool-second-completed")).toBe(true);
    const elapsed = performance.now() - started;
    const finished = codeResult(f.events, "code-run");
    expect(finished.isError).toBe(false);
    expect(finished.result.details.status).toBe("ok");
    expect(finished.result.content[0]?.text).toContain("completed first");
    expect(finished.result.content[0]?.text).toContain("completed second");
    expect(finished.result.content[0]?.text).toContain("41");
    const history = await f.messages();
    const savedResult = history.find((message) => message.toolCallId === "code-run")!;
    expect(savedResult.nestedCalls?.calls).toEqual([
      expect.objectContaining({ name: "write", status: "ok", arguments: { path: "first", content: "written once" } }),
      expect.objectContaining({ name: "read", status: "ok", arguments: { path: "second" } }),
    ]);
    expect(text(savedResult)).not.toContain("queued correction");
    expect(history.filter(message => message.role === "user").map(text))
      .toEqual(["run the script", "first queued correction", "second queued correction"]);
    const contexts = async () => (await readFile(path.join(f.directory, "contexts.jsonl"), "utf8"))
      .trim().split("\n").map(line => JSON.parse(line) as { request: number; messages: Message[] });
    const checkProjected = (messages: Message[]) => {
      const result = messages.find(message => message.toolCallId === "code-run")!;
      const body = text(result);
      expect(body).toContain("completed first");
      expect(body).toContain("completed second");
      expect(body).toContain("first queued correction");
      expect(body.indexOf("first queued correction")).toBeLessThan(body.indexOf("second queued correction"));
      expect(body.match(/first queued correction/g)).toHaveLength(1);
      expect(body.match(/second queued correction/g)).toHaveLength(1);
      expect(messages.filter(message => message.role === "user").map(text)).not.toContain("first queued correction");
      expect(messages.filter(message => message.role === "user").map(text)).not.toContain("second queued correction");
    };
    const requests = await contexts();
    expect(requests).toHaveLength(2);
    checkProjected(requests[1]!.messages);
    expect((await f.client.getQueue()).messages).toEqual([]);
    expect((await readFile(path.join(f.directory, "calls.jsonl"), "utf8")).trim().split("\n").map(line => JSON.parse(line)))
      .toEqual([{ label: "first" }, { label: "second" }]);

    await nextCode(f.directory, "code-large", { code: 'print("begin\\n" + "x" * 100000 + "\\nlast")' });
    await f.client.prompt("produce the large result", "steer", "code-large-input");
    await f.settled();
    const large = codeResult(f.events, "code-large").result;
    expect(large.details.status).toBe("ok");
    expect(Buffer.byteLength(large.content[0]!.text)).toBeLessThan(8192);
    expect(large.content[0]!.text).toContain("begin");
    expect(large.content[0]!.text).toContain("last");
    const output = large.details.output;
    expect(output?.bytes).toBeGreaterThan(100000);
    expect(output?.storedBytes).toBe(output?.bytes);

    await f.client.restart();
    await f.client.getState();
    await nextCode(f.directory, "code-output-page", { output: output!.id, offset: output!.bytes - 32 });
    await f.client.prompt("read the saved ending", "steer", "code-page-input");
    await f.settled();
    expect(codeResult(f.events, "code-output-page").result.content[0]!.text).toContain("last");
    await nextCode(f.directory, "code-state", { code: "print(counter)" });
    await f.client.prompt("read the restored variable", "steer", "code-state-input");
    await f.settled();
    expect(codeResult(f.events, "code-state").result.content[0]!.text).toBe("41\n");
    expect((await readFile(path.join(f.directory, "calls.jsonl"), "utf8")).trim().split("\n")).toHaveLength(2);
    checkProjected((await contexts()).at(-1)!.messages);
    console.log("Completed Python boundary steering offline latency: " + Math.round(elapsed) + " ms");
  } finally { await f.cleanup(); }
}, 45_000);
