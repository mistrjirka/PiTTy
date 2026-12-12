import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import path from "node:path";

const executable = process.env.PITTY_TEST_MANAGED_RUNTIME;
const integrationTest = executable ? test : test.skip;

integrationTest("managed runtime exposes GPT-6.3 Astra with the upstream Codex capabilities", () => {
  const runtime = path.dirname(path.dirname(executable!));
  const check = spawnSync(process.env.PITTY_NODE_EXECUTABLE ?? "node", ["--input-type=module", "-e", `
    import assert from 'node:assert/strict';
    import { pathToFileURL } from 'node:url';
    import path from 'node:path';
    const root = process.argv[1];
    const { getBuiltinModel, builtinProviders } = await import(pathToFileURL(path.join(root, 'node_modules/@earendil-works/pi-ai/dist/providers/all.js')));
    const provider = builtinProviders().find(p => p.id === 'openai-codex');
    const model = provider.getModels().find(m => m.id === 'gpt-6.3-astra');
    assert.ok(model, 'Astra must be selectable from the Codex provider');
    assert.equal(model.contextWindow, 272000);
    assert.equal(model.maxTokens, 128000);
    assert.equal(model.thinkingLevelMap.off, null);
    assert.equal(model.thinkingLevelMap.xhigh, 'xhigh');
    assert.equal(model.cost.input, 8);
    assert.equal(model.cost.output, 40);
    assert.equal(model.cost.cacheRead, 0.4);
    assert.equal(model.compat.supportsToolSearch, true);
    assert.equal(model.compat.supportsAdditionalTools, true);
    assert.equal(model.compat.supportsMidConvoEffort, true);
    assert.ok(provider.getModels().some(m => m.id === 'gpt-6.2-sol'));
    for (const id of ['openai', 'azure']) assert.ok(getBuiltinModel(id, 'gpt-6.3-astra'));
  `, runtime], { encoding: "utf8", timeout: 15_000 });
  expect(check.error).toBeUndefined();
  expect(check.stderr).toBe("");
  expect(check.status).toBe(0);
}, 20_000);
