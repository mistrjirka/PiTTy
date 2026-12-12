/** Test the actual bundled managed runtime, including disk recovery and migration. */
import { test, expect } from "bun:test";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { pathToFileURL } from "node:url";

const runtime = process.env.PITTY_TEST_MANAGED_RUNTIME;
const managedTest = runtime ? test : test.skip;

async function modules() {
	const core = join(dirname(runtime!), "core");
	return {
		...await import(pathToFileURL(join(core, "session-manager.js")).href),
		...await import(pathToFileURL(join(core, "session-lazy-state.js")).href),
	};
}
const state = "a".repeat(18 * 1024) + " unicode 🎓 \"quoted\"";
function result(value: string, name = "code") {
	return {
		role: "toolResult", toolCallId: "call-1", toolName: name,
		content: [{ type: "text", text: "done" }],
		isError: false, timestamp: 2, details: { state: value, status: "ok", calls: [] },
	};
}
function writeFixture(folder: string, version: number, value: string, name = "code") {
	const file = join(folder, "session.jsonl");
	const header = { type: "session", id: "lazy", version, cwd: folder, timestamp: new Date().toISOString() };
	const entry = { type: "message", id: "code1234", parentId: null, timestamp: new Date().toISOString(), message: result(value, name) };
	writeFileSync(file, JSON.stringify(header) + "\n" + JSON.stringify(entry) + "\n");
	return file;
}

managedTest("16 KiB snapshots stay on disk, restore exact Unicode state, and survive migration", async () => {
	const folder = mkdtempSync(join(tmpdir(), "pitty-lazy-medium-"));
	try {
		const { loadEntriesFromFile, SessionManager, deferredStateForDetails } = await modules();
		const file = writeFixture(folder, 2, state);
		const details = loadEntriesFromFile(file)[1].message.details;
		expect(deferredStateForDetails(details)).toBeDefined();
		expect(details.state).toBe(state);
		const session = SessionManager.open(file);
		const migrated = session.getEntries()[0].message.details;
		expect(migrated.state).toBe(state);
		expect(deferredStateForDetails(migrated)).toBeDefined();
		session.appendSessionInfo("renamed");
		expect(SessionManager.open(file).getEntries()[0].message.details.state).toBe(state);
		expect(JSON.parse(readFileSync(file, "utf8").split("\n")[1]!).message.details.state).toBe(state);
	} finally { rmSync(folder, { recursive: true, force: true }); }
});

managedTest("newly persisted medium snapshots are deferred; tiny states remain inline", async () => {
	const folder = mkdtempSync(join(tmpdir(), "pitty-lazy-append-"));
	try {
		const { SessionManager, deferredStateForDetails } = await modules();
		const session = SessionManager.create(folder, folder);
		session.appendMessage({ role: "user", content: "start", timestamp: 1 });
		const message = result(state);
		session.appendMessage(message);
		expect(deferredStateForDetails(message.details)).toBeDefined();
		expect(message.details.state).toBe(state);
		const small = { ...result("small"), toolCallId: "call-2" };
		session.appendMessage(small);
		expect(deferredStateForDetails(small.details)).toBeUndefined();
		const reopened = SessionManager.open(session.getSessionFile());
		expect(reopened.getEntries()[1].message.details.state).toBe(state);
		expect(reopened.getEntries()[2].message.details.state).toBe("small");
	} finally { rmSync(folder, { recursive: true, force: true }); }
});
