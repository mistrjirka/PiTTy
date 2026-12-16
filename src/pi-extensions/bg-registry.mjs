/** Match the active session in both pi-bg-bash 0.7 and 0.8.
 * The newer registry is keyed by session ID; never select an unrelated session. */
const LEGACY = Symbol.for("pi-bg-bash.registry");
const SESSIONS = Symbol.for("pi-bg-bash.sessions");

export function backgroundRegistry(sessionId) {
	if (typeof sessionId !== "string") return undefined;
	const sessions = globalThis[SESSIONS];
	const current = sessions instanceof Map ? sessions.get(sessionId) : undefined;
	if (sessions instanceof Map) return current?.sessionId === sessionId ? current : undefined;
	// At session_start the legacy plugin still holds the previous Pi context.
	// Readers filter task.ownerSessionId. Only promotion needs the live context.
	return globalThis[LEGACY];
}

export function ownsForeground(registry, sessionId) {
	if (!registry || typeof sessionId !== "string" || registry.ending) return false;
	if (registry.sessionId !== undefined && registry.sessionId !== sessionId) return false;
	try {
		return registry.ctx?.sessionManager?.getSessionId() === sessionId;
	} catch (error) {
		// Pi can invalidate the context while a launch gate is pending.
		if (error?.message?.startsWith("This extension ctx is stale")) return false;
		throw error;
	}
}
