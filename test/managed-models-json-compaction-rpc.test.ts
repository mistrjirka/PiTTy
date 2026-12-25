/** Verify the real managed RPC and wire-level cache-prefix replay on a synthetic, stateless HTTP endpoint. */
import { expect, test } from "bun:test";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PiRpcClient } from "../src/rpc/pi-rpc-client.ts";

const executable = process.env.PITTY_TEST_MANAGED_RUNTIME;
const run = executable ? test : test.skip;
async function idle(client: PiRpcClient) {
  const deadline = Date.now() + 15_000;
  do {
    if (!(await client.getState()).isStreaming) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  } while (Date.now() < deadline);
  throw new Error("Synthetic request did not finish");
}

run("models.json OpenAI-compatible provider can select cache-aware and replay its exact completed request prefix", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "pitty-models-json-cache-"));
  type Wire = { messages: unknown[]; model: string; stream: boolean; tools?: unknown; [key: string]: unknown };
  const requests: Wire[] = [];
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, async fetch(req) {
    if (new URL(req.url).pathname !== "/v1/chat/completions") return new Response("not found", { status: 404 });
    const body = await req.json() as Wire;
    requests.push(body);
    const checkpoint = JSON.stringify(body.messages.at(-1)).includes("Prepare a complete context checkpoint");
    const responseText = checkpoint ? "Goal: Preserve synthetic work. Next Steps: continue." : "Synthetic answer.";
    const base = { id: "chatcmpl-fixture", object: "chat.completion.chunk", created: 1, model: "fixture" };
    const chunks = [
      { ...base, choices: [{ index: 0, delta: { role: "assistant", content: responseText }, finish_reason: null }] },
      { ...base, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
      { ...base, choices: [], usage: { prompt_tokens: 20000, completion_tokens: 10, total_tokens: 20010,
        prompt_tokens_details: { cached_tokens: checkpoint ? 19000 : 0 } } },
    ];
    return new Response(chunks.map(x => `data: ${JSON.stringify(x)}\n\n`).join("") + "data: [DONE]\n\n", {
      headers: { "content-type": "text/event-stream", "cache-control": "no-cache" },
    });
  }});
  const model = { id: "fixture", name: "Fixture", contextWindow: 128000, maxTokens: 4096 };
  await writeFile(path.join(root, "models.json"), JSON.stringify({ providers: {
    local: { baseUrl: `http://127.0.0.1:${server.port}/v1`, api: "openai-completions", apiKey: "fixture-key", models: [model] },
    // Mixed API providers are intentionally not advertised as universally safe.
    mixed: { baseUrl: `http://127.0.0.1:${server.port}/v1`, api: "openai-completions", apiKey: "fixture-key", models: [model, { ...model, id: "other", api: "openai-responses" }] },
  }}));
  await writeFile(path.join(root, "settings.json"), JSON.stringify({ packages: [], defaultProvider: "local", defaultModel: "fixture", compaction: { method: "extension", cacheAwareTargetTokens: 2000 }, cacheMaintenance: "off", retry: { enabled: false } }));
  const client = new PiRpcClient({ cwd: root, executable: executable!, args: ["--no-session", "--no-extensions", "--no-skills", "--no-prompt-templates", "--no-tools", "--provider", "local", "--model", "fixture"], env: {
    PI_CODING_AGENT_DIR: root, XDG_STATE_HOME: path.join(root, "state"), PITTY_DISABLE_FORK_CODE_TOOL: "1", PI_OFFLINE: "1",
  }, requestTimeoutMs: 15000 });
  try {
    await client.start();
    expect((await client.getState()).compactionMethods?.find(x => x.id === "cache-aware")?.available).toBe(true);
    expect((await client.getState()).compactionMethod).toBe("extension");
    await client.setCompactionMethod("cache-aware");
    expect((await client.getState()).compactionMethod).toBe("cache-aware");
    const until = Date.now() + 5000;
    while (JSON.parse(await readFile(path.join(root, "settings.json"), "utf8")).compaction.method !== "cache-aware") {
      if (Date.now() > until) throw new Error("Saved preference did not persist");
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    await client.prompt("Old synthetic evidence " + "important previous context ".repeat(3000));
    await idle(client);
    await client.prompt("Latest synthetic work " + "recent evidence ".repeat(300));
    await idle(client);
    const result = await client.compact() as { details: { method: string; cacheReadTokens: number; complete: boolean } };
    expect(result.details).toMatchObject({ method: "cache-aware", cacheReadTokens: 19000, complete: true });
    expect(requests.length).toBe(3);
    const [main, aside] = requests.slice(-2);
    expect(aside!.messages.slice(0, -1)).toEqual(main!.messages);
    expect(JSON.stringify(aside!.messages.at(-1))).toContain("Prepare a complete context checkpoint");
    expect(JSON.stringify(await client.getMessages())).toContain("Preserve synthetic work");
    // A provider with multiple unrelated API implementations must not appear eligible.
    await client.setModel("mixed", "fixture");
    expect((await client.getState()).compactionMethods?.find(x => x.id === "cache-aware")?.available).toBe(false);
    await client.setCacheMaintenance("compact");
    expect((await client.getState()).cacheMaintenanceStatus).toMatchObject({ state: "inactive", action: "compact", reason: expect.stringContaining("no isolated summary capability") });
    expect(requests.length).toBe(3);
  } finally { await client.stop(); server.stop(true); await rm(root, { recursive: true, force: true }); }
}, 45_000);

run("built-in OpenAI, Anthropic, and OpenCode Go retain their isolated cache capability offline", async () => {
  for (const [provider, model, key] of [["openai", "gpt-4.1-mini", "OPENAI_API_KEY"],
    ["anthropic", "claude-haiku-4-5", "ANTHROPIC_API_KEY"], ["opencode-go", "minimax-m4", "OPENCODE_API_KEY"]] as const) {
    const root = await mkdtemp(path.join(os.tmpdir(), "pitty-builtin-cache-smoke-"));
    await writeFile(path.join(root, "settings.json"), JSON.stringify({ packages: [], defaultProvider: provider, defaultModel: model }));
    const client = new PiRpcClient({ cwd: root, executable: executable!, args: ["--no-session", "--no-extensions", "--no-skills", "--no-prompt-templates", "--no-tools", "--provider", provider, "--model", model], env: {
      PI_CODING_AGENT_DIR: root, XDG_STATE_HOME: path.join(root, "state"), PITTY_DISABLE_FORK_CODE_TOOL: "1", PI_OFFLINE: "1", [key]: "offline-fixture-never-sent",
    }, requestTimeoutMs: 15000 });
    try {
      await client.start();
      const state = await client.getState();
      expect(state.model?.provider).toBe(provider);
      expect(state.compactionMethods?.find(x => x.id === "cache-aware")?.available).toBe(true);
      expect(state.compactionMethod).toBe("cache-aware");
    } finally { await client.stop(); await rm(root,{ recursive: true, force: true }); }
  }
}, 30_000);
