/** Checks the real packaged provider/tool boundary with a synthetic offline model. */
import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PiRpcClient } from "../src/rpc/pi-rpc-client.ts";

const executable = process.env.PITTY_TEST_MANAGED_RUNTIME;
const memoryExtension = process.env.PITTY_TEST_MEMORY_EXTENSION;
const managedTest = executable ? test : test.skip;
const memoryTest = executable && memoryExtension ? test : test.skip;
const memoryGuidance = "Save durable information to persistent memory that survives across sessions.";

type ToolDeclaration = {
  name: string;
  description: string;
  parameters: { properties: Record<string, { type?: string }>; required?: string[] };
};
type ProviderRequest = {
  prompt: string;
  tools: ToolDeclaration[];
  results: Array<{ toolName: string; isError: boolean; content: Array<{ type: string; text?: string }> }>;
};
type FixtureOptions = { explicitSection?: boolean; memoryPrompt?: "default" | "custom" | "forced" };

async function fixture(options: FixtureOptions = {}) {
  if (!executable || !existsSync(executable)) throw new Error("PITTY_TEST_MANAGED_RUNTIME must exist.");
  if (options.memoryPrompt && (!memoryExtension || !existsSync(memoryExtension))) {
    throw new Error("PITTY_TEST_MEMORY_EXTENSION must point to pi-eigen-memory/src/index.ts.");
  }
  const directory = await mkdtemp(path.join(os.tmpdir(), "pitty-prompt-overhead-"));
  const agentDirectory = path.join(directory, "agent");
  await mkdir(agentDirectory);
  await writeFile(path.join(directory, "input.txt"), "NATIVE_READ_RESULT");
  await writeFile(path.join(agentDirectory, "settings.json"), JSON.stringify({
    defaultProvider: "pitty-prompt-fixture", defaultModel: "fixture", defaultThinkingLevel: "off",
    packages: [], compaction: { enabled: false }, cacheMaintenance: "off", retry: { enabled: false },
  }));
  if (options.memoryPrompt) {
    await writeFile(path.join(agentDirectory, "hermes-memory-config.json"), JSON.stringify({
      memoryMode: "policy-only", memoryPolicyStyle: "none", lazyInitialization: true,
      reviewEnabled: false, eigenLearningEnabled: false, eigenRecallEnabled: false,
      correctionDetection: false, flushOnCompact: false, flushOnShutdown: false,
      autoConsolidate: false, skillsEnabled: false, standingInstructionsEnabled: false,
      memorySearchEnabled: false,
    }));
  }
  const runtime = path.dirname(path.dirname(executable));
  const ai = pathToFileURL(path.join(runtime, "node_modules", "@earendil-works", "pi-ai", "dist", "index.js")).href;
  const typebox = pathToFileURL(createRequire(path.join(runtime, "package.json")).resolve("typebox")).href;
  const provider = path.join(directory, "provider.mjs");
  const source = await readFile(path.join(import.meta.dir, "fixtures", "managed-prompt-overhead-extension.mjs"), "utf8");
  await writeFile(provider, source.replace('"@earendil-works/pi-ai"', JSON.stringify(ai)).replace('"typebox"', JSON.stringify(typebox)));
  const selectedTools = ["read", "prompt_probe", ...(options.memoryPrompt ? ["memory_add", "memory_replace", "memory_remove"] : [])];
  const client = new PiRpcClient({
    cwd: directory, executable,
    args: ["--no-session", "--no-extensions", "--no-skills", "--no-prompt-templates",
      "--tools", selectedTools.join(","), "--extension", provider,
      ...(options.memoryPrompt ? ["--extension", memoryExtension!] : []),
      ...(options.memoryPrompt === "custom" ? ["--system-prompt", "CUSTOM_PROMPT_MARKER"] : []),
      "--provider", "pitty-prompt-fixture", "--model", "fixture"],
    env: {
      PI_CODING_AGENT_DIR: agentDirectory, PI_OFFLINE: "1", PITTY_DISABLE_FORK_CODE_TOOL: "1",
      PITTY_PROMPT_FIXTURE_DIR: directory,
      PITTY_PROMPT_EXPLICIT_SECTION: options.explicitSection ? "1" : "0",
      PITTY_PROMPT_FORCE: options.memoryPrompt === "forced" ? "1" : "0",
      XDG_STATE_HOME: path.join(directory, "state"),
    },
    requestTimeoutMs: 15_000,
  });
  const cleanup = async () => { await client.stop(); await rm(directory, { recursive: true, force: true }); };
  try { await client.start(); await client.getState(); } catch (error) { await cleanup(); throw error; }
  return {
    client, directory, cleanup,
    async run(): Promise<ProviderRequest[]> {
      await client.prompt("Exercise the declared native tools.");
      const deadline = Date.now() + 15_000;
      while ((await client.getState()).isStreaming) {
        if (Date.now() > deadline) throw new Error("Prompt fixture did not settle.");
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      return (await readFile(path.join(directory, "requests.jsonl"), "utf8"))
        .trim().split("\n").map((line) => JSON.parse(line) as ProviderRequest);
    },
  };
}

function checkNativeTools(requests: ProviderRequest[]): void {
  expect(requests).toHaveLength(2);
  const initial = requests[0]!;
  const read = initial.tools.find((tool) => tool.name === "read");
  expect(read?.parameters.properties.path?.type).toBe("string");
  expect(read?.description).toContain("Read the contents of a file");
  const probe = initial.tools.find((tool) => tool.name === "prompt_probe");
  expect(probe?.parameters).toMatchObject({ properties: { value: { type: "string" } }, required: ["value"] });
  expect(probe?.description).toBe("Return the supplied value for an offline integration check.");
  expect(requests[1]!.tools).toEqual(initial.tools);
  const results = requests[1]!.results;
  expect(results.find((result) => result.toolName === "read")).toMatchObject({
    isError: false, content: [expect.objectContaining({ text: expect.stringContaining("NATIVE_READ_RESULT") })],
  });
  expect(results.find((result) => result.toolName === "prompt_probe")).toMatchObject({
    isError: false, content: [expect.objectContaining({ text: "PROMPT_PROBE_EXECUTED: native argument survived" })],
  });
}

managedTest("managed prompt keeps native tools callable without a duplicate directory", async () => {
  const f = await fixture();
  try {
    const requests = await f.run();
    checkNativeTools(requests);
    expect(await readFile(path.join(f.directory, "probe-executed"), "utf8")).toBe("native argument survived");
    expect(requests[0]!.prompt.match(/PROMPT_PROBE_REQUIRED_GUIDANCE/g)).toHaveLength(1);
    expect(requests[0]!.prompt).not.toContain("PROMPT_PROBE_DUPLICATE_SNIPPET");
    expect(requests[0]!.prompt).not.toContain("<tools>");
  } finally { await f.cleanup(); }
}, 30_000);

managedTest("managed prompt preserves an explicit custom tools section", async () => {
  const f = await fixture({ explicitSection: true });
  try {
    const requests = await f.run();
    checkNativeTools(requests);
    expect(requests[0]!.prompt).toContain("<tools>\nEXPLICIT_CUSTOM_TOOLS_SECTION\n</tools>");
    expect(requests[0]!.prompt).not.toContain("PROMPT_PROBE_DUPLICATE_SNIPPET");
  } finally { await f.cleanup(); }
}, 30_000);

for (const memoryPrompt of ["default", "custom", "forced"] as const) {
  memoryTest("managed memory guidance appears once with " + memoryPrompt + " prompt and preserves write schemas", async () => {
    const f = await fixture({ memoryPrompt });
    try {
      const requests = await f.run();
      checkNativeTools(requests);
      const initial = requests[0]!;
      expect(initial.prompt.split(memoryGuidance)).toHaveLength(2);
      if (memoryPrompt === "custom") expect(initial.prompt).toContain("CUSTOM_PROMPT_MARKER");
      if (memoryPrompt === "forced") expect(initial.prompt).toContain("FORCED_PROMPT_MARKER");
      for (const [name, required] of [
        ["memory_add", ["target", "content"]],
        ["memory_replace", ["target", "old_text", "content"]],
        ["memory_remove", ["target", "old_text"]],
      ] as const) {
        const tool = initial.tools.find((candidate) => candidate.name === name);
        expect(tool).toBeDefined();
        expect(tool!.description).not.toContain(memoryGuidance);
        expect(tool!.parameters.required).toEqual(expect.arrayContaining([...required]));
      }
      expect(requests[1]!.prompt.split(memoryGuidance)).toHaveLength(2);
    } finally { await f.cleanup(); }
  }, 30_000);
}
