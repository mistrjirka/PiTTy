/** Resolve and activate explicit Markdown destinations on the PiTTy host. */
import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";
import { homedir, hostname } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Toast } from "../types.ts";

export function webLink(raw: string): string | undefined {
	if (/[\x00-\x20\x7f]/.test(raw)) return undefined;
	try {
		const url = new URL(raw);
		if ((url.protocol === "https:" || url.protocol === "http:") &&
			url.hostname && !url.username && !url.password) return raw;
	} catch { /* Not a web URL. */ }
	return undefined;
}

export type LinkDestination = { kind: "web" | "path"; value: string };

export function resolveMarkdownLink(raw: string, cwd: string): LinkDestination | undefined {
	const web = webLink(raw);
	if (web) return { kind: "web", value: web };
	if (!raw || /[\x00-\x1f\x7f]/.test(raw) || /^[#?]/.test(raw)) return;
	try {
		let filename: string;
		if (/^file:\/\//i.test(raw)) {
			const url = new URL(raw);
			if (url.hostname || url.username || url.password || url.search || url.hash) return;
			filename = fileURLToPath(url);
		} else {
			filename = decodeURIComponent(raw);
			// Do not treat other schemes or network shares as local files.
			if (/^[a-z][a-z\d+.-]*:/i.test(filename) && !path.isAbsolute(filename)) return;
			if (filename.startsWith("~/") || filename.startsWith("~\\"))
				filename = path.join(homedir(), filename.slice(2));
		}
		if (!filename || /[\x00-\x1f\x7f]/.test(filename) ||
			/^[#?]/.test(filename) || /^[\\/]{2}/.test(filename)) return;
		return { kind: "path", value: path.resolve(cwd, filename) };
	} catch { /* Invalid percent encoding or file URL. */ }
	return;
}

export interface MarkdownLinkActions {
	cwd: string;
	copy: (text: string) => boolean;
	notify: (text: string, tone?: Toast["tone"], durationMs?: number) => void;
}

type LinkHost = {
	remote: boolean;
	name: string;
	desktop: boolean;
	isDirectory: (filename: string) => Promise<boolean>;
	open: (destination: string) => Promise<void>;
};

function openDesktop(destination: string): Promise<void> {
	const command = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
	return new Promise((resolve, reject) => {
		const child = spawn(command, [destination], { detached: true, stdio: "ignore", shell: false });
		child.once("error", reject);
		child.once("exit", (code) => {
			// Explorer returns 1 for some successful folder opens.
			if (code === 0 || (process.platform === "win32" && code === 1)) resolve();
			else reject(new Error("Desktop opener failed"));
		});
		child.unref();
	});
}

function currentHost(): LinkHost {
	return {
		remote: Boolean(process.env.SSH_CONNECTION || process.env.SSH_TTY || process.env.SSH_CLIENT),
		name: hostname(),
		desktop: process.platform !== "linux" || Boolean(process.env.DISPLAY || process.env.WAYLAND_DISPLAY),
		isDirectory: async (filename) => (await stat(filename)).isDirectory(),
		open: openDesktop,
	};
}

export async function activateMarkdownLink(
	raw: string,
	copyOnly: boolean,
	actions: MarkdownLinkActions,
	host: LinkHost = currentHost(),
): Promise<void> {
	const destination = resolveMarkdownLink(raw, actions.cwd);
	if (!destination) return;
	const { kind, value } = destination;
	const location = kind === "path" && host.remote ? `${host.name}: ${value}` : value;
	const copy = (reason: string) => {
		let copied = false;
		try { copied = actions.copy(value); } catch { /* Still show the destination. */ }
		actions.notify(`${reason}${copied ? " (copied)" : " (clipboard unavailable)"}: ${location}`,
			copied ? "info" : "warning", 8000);
	};
	if (copyOnly || host.remote || !host.desktop) {
		copy(copyOnly ? "Link destination" : host.remote ? "Remote link" : "No desktop");
		return;
	}
	try {
		// Reveal files in their containing folder instead of running executables.
		const target = kind === "path" && !(await host.isDirectory(value)) ? path.dirname(value) : value;
		await host.open(target);
		if (kind === "path") actions.notify(`Location: ${location}`, "info", 8000);
	} catch {
		copy("Cannot open link");
	}
}
