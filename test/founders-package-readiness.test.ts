import { afterEach, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { foundersCatalog } from "../scripts/founders-catalog.mjs";
import { packageReady } from "../scripts/founders-setup.mjs";

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true }); });

test.each([
  ["skills", "0.1.0", false],
  ["skills", "0.2.0-rc.1", false],
  ["skills", "0.2.0", false],
  ["skills", "0.2.0+local", false],
  ["skills", "0.2.1", false],
  ["skills", "0.2.2-rc.1", false],
  ["skills", "0.2.2", false],
  ["skills", "0.2.5", false],
  ["skills", "0.2.6-rc.1", false],
  ["skills", "0.2.6", true],
  ["skills", "0.2.6+local", true],
  ["skills", "0.3.0", true],
  ["skills", "invalid", false],
  ["subagents", "0.5.25", false],
  ["subagents", "0.5.26", false],
  ["subagents", "0.5.27", false],
  ["subagents", "0.5.28", false],
  ["subagents", "0.5.29-rc.1", false],
  ["subagents", "0.5.29", false],
  ["subagents", "0.5.31", false],
  ["subagents", "0.5.32-rc.1", false],
  ["subagents", "0.5.32", false],
  ["subagents", "0.6.0-rc.1", false],
  ["subagents", "0.6.0", false],
  ["subagents", "0.6.0+local", false],
  ["subagents", "0.6.1", false],
  ["subagents", "0.6.2-rc.1", false],
  ["subagents", "0.6.2", false],
  ["subagents", "0.6.3-rc.1", false],
  ["subagents", "0.6.3", false],
  ["subagents", "0.6.4-rc.1", false],
  ["subagents", "0.6.4", false],
  ["subagents", "0.6.5-rc.1", false],
  ["subagents", "0.6.5", false],
  ["subagents", "0.6.5+local", false],
  ["subagents", "0.6.6-rc.1", false],
  ["subagents", "0.6.6", false],
  ["subagents", "0.6.6+local", false],
  ["subagents", "0.6.7-rc.1", false],
  ["subagents", "0.6.8-rc.1", false],
  ["subagents", "0.6.7", false],
  ["subagents", "0.6.8", true],
  ["subagents", "0.6.7+local", false],
  ["subagents", "0.6.8+local", true],
  ["memory", "0.11.9", false],
  ["memory", "0.12.0-rc.1", false],
  ["memory", "0.12.0", false],
  ["memory", "0.12.0+local", false],
  ["memory", "0.12.1-rc.1", false],
  ["memory", "0.12.1", false],
  ["memory", "0.12.1+local", false],
  ["memory", "0.12.9", false],
  ["memory", "0.13.0-rc.1", false],
  ["memory", "0.13.0", true],
  ["memory", "0.13.0+local", true],
  ["memory", "0.14.0", true],
  ["memory", "invalid", false],
  ["compaction", "0.4.7", false],
  ["compaction", "0.4.8", false],
  ["compaction", "0.4.9-rc.1", false],
  ["compaction", "0.4.10-rc.1", false],
  ["compaction", "0.4.9", false],
  ["compaction", "0.4.10", true],
  ["compaction", "0.4.9+local", false],
  ["compaction", "0.4.10+local", true],
  ["compaction", "0.5.0", true],
  ["compaction", "invalid", false],
] as const)("maintained %s package version %s", (id, version, expected) => {
  const entry = foundersCatalog().find((candidate) => candidate.id === id)!;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pitty-package-readiness-"));
  roots.push(root);
  fs.writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: entry.names[0], version }));
  for (const file of entry.files) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), "{}");
  }
  expect(packageReady(entry, root)).toBe(expected);
  // Case and transport aliases identify the same maintained package.
  const repository = { skills: "PiTTy-Skills", subagents: "pi-subagent", memory: "pi-eigen-memory", compaction: "pi-one-round-compaction" }[id];
  const source = "git:git@github.com:MISTRJIRKA/" + repository + ".git";
  expect(packageReady({ ...entry, source }, root)).toBe(expected);
  // A deliberate Git ref can retain its older compatible API and content.
  expect(packageReady({ ...entry, source: source + "@custom/older" }, root)).toBe(true);
});


test("maintained DoppelClaude requires the pending-input bridge and every other catalog entrypoint", () => {
  const entry = foundersCatalog().find(candidate => candidate.id === "doppelclaude")!;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pitty-doppel-readiness-"));
  roots.push(root);
  fs.writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: entry.names[0], version: entry.minimumVersion?.version ?? "1.0.0" }));
  expect(entry.files).toContain("packages/doppelclaude/dist/pending-input.js");
  for (const file of entry.files) {
    fs.mkdirSync(path.dirname(path.join(root, file)), {recursive:true});
    fs.writeFileSync(path.join(root, file), "// fixture");
  }
  expect(packageReady(entry,root)).toBe(true);
  for (const file of entry.files) {
    fs.unlinkSync(path.join(root,file));
    expect(packageReady(entry,root)).toBe(false);
    fs.writeFileSync(path.join(root,file),"// fixture");
    expect(packageReady(entry,root)).toBe(true);
  }
});
