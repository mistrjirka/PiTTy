import { expect, test } from "bun:test";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { activateMarkdownLink, resolveMarkdownLink } from "../src/ui/markdown-link-action.ts";

const cwd = path.resolve("workspace", "project");
const folder = path.join(cwd, "my screenshots");

test("resolves absolute, relative, encoded and local file URL paths", () => {
	for (const raw of [folder, "./my%20screenshots", "my%20screenshots", pathToFileURL(folder).href]) {
		expect(resolveMarkdownLink(raw, cwd)).toEqual({ kind: "path", value: folder });
	}
	expect(resolveMarkdownLink("https://example.com/a", cwd)).toEqual({ kind: "web", value: "https://example.com/a" });
	for (const raw of ["#fragment", "javascript:alert(1)", "file://elsewhere/tmp/foo", "file:relative", "https://user:pass@example.com/", "abc%0Adef", "%00", "//server/share", "smb://server/share"])
		expect(resolveMarkdownLink(raw, cwd)).toBeUndefined();
});

function fixture(overrides: { remote?: boolean; desktop?: boolean; directory?: boolean; fail?: boolean; clipboard?: boolean } = {}) {
	const copied: string[] = [];
	const opened: string[] = [];
	const notices: string[] = [];
	const host = {
		remote: overrides.remote ?? false, desktop: overrides.desktop ?? true, name: "test-host",
		isDirectory: async () => overrides.directory ?? true,
		open: async (target: string) => {
			if (overrides.fail) throw new Error("failed");
			opened.push(target);
		},
	};
	const actions = {
		cwd,
		copy: (value: string) => { copied.push(value); return overrides.clipboard ?? true; },
		notify: (text: string) => { notices.push(text); },
	};
	return { copied, opened, notices, activate: (raw: string, copyOnly = false) => activateMarkdownLink(raw, copyOnly, actions, host) };
}

test("local directory opens, file is revealed without executing it", async () => {
	const directory = fixture();
	await directory.activate("./my%20screenshots");
	expect(directory.opened).toEqual([folder]);
	expect(directory.notices[0]).toContain(folder);
	const file = fixture({ directory: false });
	await file.activate("./my%20screenshots/image.png");
	expect(file.opened).toEqual([folder]);
	expect(file.notices[0]).toContain(path.join(folder, "image.png"));
});

test("SSH, headless, Ctrl-click and failed opens copy without launching and report destination", async () => {
	for (const options of [{ remote: true }, { desktop: false }, { fail: true }, {}]) {
		const f = fixture(options);
		await f.activate("./my%20screenshots", Object.keys(options).length === 0);
		expect(f.opened).toEqual([]);
		expect(f.copied).toEqual([folder]);
		expect(f.notices[0]).toContain(folder);
		if ("remote" in options) expect(f.notices[0]).toContain("test-host");
	}
	const unsupported = fixture({ remote: true, clipboard: false });
	await unsupported.activate("./my%20screenshots");
	expect(unsupported.notices[0]).toContain("clipboard unavailable");
	expect(unsupported.notices[0]).toContain(folder);
});

test("remote web links copy locally, regular web links launch normally", async () => {
	const local = fixture();
	await local.activate("https://example.com");
	expect(local.opened).toEqual(["https://example.com"]);
	const remote = fixture({ remote: true });
	await remote.activate("https://example.com");
	expect(remote.opened).toEqual([]);
	expect(remote.copied).toEqual(["https://example.com"]);
});
