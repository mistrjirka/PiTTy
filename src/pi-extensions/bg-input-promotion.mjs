/**
 * Release pi-bg-bash's foreground wait after RPC input has entered Pi's queue.
 * The plugin retains the same process, log and task completion handling.
 */
import { backgroundRegistry } from "./bg-registry.mjs";

/** Return tasks adopted by this handoff, or none when the plugin is absent. */
export async function promoteForegroundCommands(registry, sessionId) {
	if (!registry || registry.ctx?.sessionManager?.getSessionId() !== sessionId ||
		!(registry.foreground instanceof Set) || !(registry.tasks instanceof Map)) return [];
	// These gates wait for launch only, never for command completion.
	if (registry.launching?.size) await Promise.all([...registry.launching]);
	if (registry.ctx?.sessionManager?.getSessionId() !== sessionId) return [];
	const before = new Set(registry.tasks.keys());
	for (const run of [...registry.foreground]) {
		if (typeof run.promote === "function") run.promote("shortcut");
	}
	return [...registry.tasks.values()].filter(
		(task) => !before.has(task.id) && task.ownerSessionId === sessionId,
	);
}

/** Manual plugin promotion clears its timer. Retain the original absolute limit. */
function preserveExecutionDeadline(task, input) {
	const timeout = input?.timeout;
	if (!Number.isFinite(timeout) || timeout <= 0 || !Number.isFinite(task.startedAt)) return;
	const deadline = task.startedAt + timeout * 1000;
	if (!Number.isFinite(deadline)) return;
	// A waitFor promotion may already have a deadline. Never move it later.
	if (task.deadline === undefined || deadline < task.deadline) task.deadline = deadline;
}

export default function backgroundInputPromotion(pi) {
	const promoted = new Map();
	let lastSessionId;
	pi.on("input_queued", async (event, ctx) => {
		if (event.source !== "rpc") return;
		const sessionId = ctx.sessionManager.getSessionId();
		lastSessionId = sessionId;
		const tasks = await promoteForegroundCommands(backgroundRegistry(sessionId), sessionId);
		if (!tasks.length) return;
		const ids = promoted.get(sessionId) ?? new Set();
		for (const task of tasks) ids.add(task.id);
		promoted.set(sessionId, ids);
	});
	pi.on("tool_result", (event, ctx) => {
		const sessionId = ctx?.sessionManager?.getSessionId() ?? lastSessionId;
		const ids = promoted.get(sessionId);
		if (event.toolName !== "bash" || !ids?.size) return;
		const registry = backgroundRegistry(sessionId);
		const task = [...(registry?.tasks?.values() ?? [])].find(
			(entry) => entry.toolCallId === event.toolCallId && ids.has(entry.id),
		);
		if (!task) return;
		preserveExecutionDeadline(task, event.input);
		ids.delete(task.id);
		if (!ids.size) promoted.delete(sessionId);
		// The plugin calls every manual promotion a keyboard shortcut.
		// Preserve its output while reporting the actual reason for this handoff.
		let changed = false;
		const content = event.content.map((part) => {
			if (part.type !== "text") return part;
			const text = part.text.replace(
				/^The user pressed ctrl\+shift\+b after [\d.]+ s: /,
				"A new user message arrived: ",
			);
			if (text === part.text) return part;
			changed = true;
			return { ...part, text };
		});
		if (changed) return {
			content,
			// Pi drops structuredContent when a hook replaces only content.
			// Codemode callers still need the plugin's task_id and raw output.
			...(event.structuredContent === undefined ? {} : { structuredContent: event.structuredContent }),
		};
	});
	pi.on("session_shutdown", (_event, ctx) => {
		const sessionId = ctx?.sessionManager?.getSessionId() ?? lastSessionId;
		promoted.delete(sessionId);
	});
}
