/** Match the active session in both pi-bg-bash 0.7 and 0.8.
 * The newer registry is keyed by session ID; never select an unrelated session. */
const LEGACY = Symbol.for("pi-bg-bash.registry");
const SESSIONS = Symbol.for("pi-bg-bash.sessions");

export function backgroundRegistry(sessionId) {
	if (typeof sessionId !== "string") return undefined;
	const sessions = globalThis[SESSIONS];
	const current = sessions instanceof Map ? sessions.get(sessionId) : undefined;
	if (current?.sessionId === sessionId) return current;
	const legacy = globalThis[LEGACY];
	return legacy?.ctx?.sessionManager?.getSessionId() === sessionId ? legacy : undefined;
}
