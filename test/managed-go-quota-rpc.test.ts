import { expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PiRpcClient } from "../src/rpc/pi-rpc-client.ts";
import { resolveBundledGoQuotaPath } from "../src/runtime-paths.ts";

const executable = process.env.PITTY_TEST_MANAGED_RUNTIME;
const run = executable ? test : test.skip;

run("managed Go model receives checkpoint notice and one continuation after a real timer", async () => {
  if (!executable) throw new Error("Missing runtime");
  const dir = await mkdtemp(path.join(os.tmpdir(), "pitty-go-test-"));
  const runtimeRoot = path.dirname(path.dirname(executable));
  const helper = pathToFileURL(path.join(runtimeRoot, "node_modules/@earendil-works/pi-ai/dist/index.js")).href;
  const extension = path.join(dir, "provider.mjs");
  const client = new PiRpcClient({
    cwd: dir, executable,
    args: ["--no-session", "--no-extensions", "--no-skills", "--no-prompt-templates", "--no-tools",
      "--extension", extension, "--extension", resolveBundledGoQuotaPath(undefined, path.resolve(import.meta.dir, "../src")),
      "--provider", "opencode-go", "--model", "fixture"],
    env: { HOME: dir, XDG_CONFIG_HOME: dir, APPDATA: dir, PI_CODING_AGENT_DIR: dir, PITTY_BTW_FIXTURE_DIR: dir,
      PITTY_DISABLE_FORK_CODE_TOOL: "1", XDG_STATE_HOME: path.join(dir, "state") },
    requestTimeoutMs: 15_000,
  });
  try {
    const configDir = path.join(dir, process.platform === "win32" ? "PiTTy" : "pitty");
    await mkdir(configDir);
    await writeFile(path.join(configDir, "go-resume.json"), JSON.stringify({ enabled: true }));
    await writeFile(path.join(dir, "settings.json"), JSON.stringify({ packages: [], retry: { enabled: false } }));
    await writeFile(path.join(dir, "auth.json"), JSON.stringify({ "opencode-go": {type: "api_key", key: "fake"} }));
    const provider = (await readFile(path.join(import.meta.dir, "fixtures/managed-cache-usage-extension.mjs"), "utf8"))
      .replace('"@earendil-works/pi-ai"', JSON.stringify(helper))
      .replaceAll("pitty-btw-fixture", "opencode-go")
      .replace("await gate(kind, options?.signal);", 'if (number === 1) throw new Error("429 five hour usage limit");');
    await writeFile(extension, provider + `
      let calls = 0;
      globalThis.fetch = async url => {
        if (url !== "https://opencode.ai/zen/go/v1/usage") throw new Error("Offline test");
        const n = ++calls;
        return Response.json({usage:{rolling:{
          status:n === 2 ? "rate-limited" : "ok", percent:n === 1 ? 90 : n === 2 ? 100 : 1,
          resetsAt:new Date(Date.now() + (n === 2 ? 200 : 18000000)).toISOString()
        }}});
      };
    `);
    await client.start();
    expect((await client.getState()).model?.provider).toBe("opencode-go");
    await client.prompt("Continue the test");
    const requests = async () => (await readFile(path.join(dir, "requests.jsonl"), "utf8").catch(() => "")).trim().split("\n");
    const deadline = Date.now() + 12000;
    while ((await requests()).length < 2 && Date.now() < deadline) await Bun.sleep(100);
    const lines = await requests();
    expect(lines[0]).toContain("10% of its five-hour quota left");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("quota is available again");
  } finally {
    await client.stop();
    await rm(dir, {recursive:true, force:true});
  }
}, 30_000);
