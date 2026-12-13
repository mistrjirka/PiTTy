import type { ConversationItem, ToolItem } from "../types.ts";
import type { SpawnGroup } from "./spawn-group.tsx";

/** Synthetic IDs cannot collide with actual conversation item IDs. */
export const TURN_TRACE_ID_PREFIX = "trace:";

export type TurnTrace = {
	id: string;
	memberIds: string[];
	toolCount: number;
	failedCount: number;
};

/**
 * Fold only completed tools before a successful final answer. A tool-use
 * response is not a final answer. Preserve all assistant text, user messages,
 * errors, notices and unfinished tools at their original positions. A clipped
 * history window may begin partway through a turn; its visible portion can
 * still be folded.
 */
export function completedTurnTraces(items: readonly ConversationItem[]): TurnTrace[] {
	const traces: TurnTrace[] = [];
	let segments: ToolItem[][] = [];
	let segment: ToolItem[] = [];
	const flush = () => {
		if (segment.length) segments.push(segment);
		segment = [];
	};
	const reset = () => { segment = []; segments = []; };
	for (const item of items) {
		if (item.kind === "user") {
			// Pi marks corrections delivered within the current tool turn. Keep
			// their text in place without abandoning the preceding completed tools.
			if (item.steeringToolCallId) flush();
			else reset();
			continue;
		}
		if (item.kind === "assistant") {
			if (item.status === "done" && item.stopReason === "stop" &&
				!item.errorMessage && item.text.trim()) {
				flush();
				for (const part of segments) {
					const last = part.at(-1)!;
					traces.push({
						// The right edge remains stable when older history is loaded.
						id: TURN_TRACE_ID_PREFIX + item.id + ":" + last.id,
						memberIds: part.map(row => row.id),
						toolCount: part.length,
						failedCount: part.filter(row => row.isError || row.status === "error").length,
					});
				}
				reset();
				continue;
			}
			if (item.status === "error" || item.errorMessage ||
				item.stopReason === "aborted" || item.stopReason === "length" ||
				item.stopReason === "error") {
				// Do not pretend an interrupted response completed successfully.
				reset();
				continue;
			}
			// Assistant prose separates tool runs and always remains visible.
			flush();
			continue;
		}
		if (item.kind === "tool" && item.status !== "streaming" && item.status !== "pending") {
			segment.push(item);
		} else {
			// System/custom notifications and active tools stay visible.
			flush();
		}
	}
	return traces;
}

export type TranscriptRowProjection = {
	rowIds: string[];
	traces: Map<string, TurnTrace & { rowIds: string[] }>;
	spawns: Map<string, SpawnGroup>;
};

/** Keep existing spawn cards nested inside a trace when all members belong to
 * that trace. A group crossing a folding boundary falls back to individual
 * cards, so no member is hidden twice or moved to another turn.
 */
export function projectTranscriptRows(
	items: readonly ConversationItem[],
	spawnGroups: ReadonlyMap<string, SpawnGroup>,
): TranscriptRowProjection {
	const owner = new Map<string, string>();
	const groups = completedTurnTraces(items);
	for (const group of groups)
		for (const id of group.memberIds) owner.set(id, group.id);
	const spawnOwner = new Map<string, string>();
	const spawns = new Map<string, SpawnGroup>();
	for (const group of spawnGroups.values()) {
		const first = group.memberIds[0];
		if (!first || !group.memberIds.every(id => owner.get(id) === owner.get(first))) continue;
		spawns.set(group.id, group);
		for (const id of group.memberIds) spawnOwner.set(id, group.id);
	}
	const rowIds = (ids: readonly string[], includeTraces: boolean) => {
		const result: string[] = [];
		const seen = new Set<string>();
		for (const id of ids) {
			const key = (includeTraces ? owner.get(id) : undefined) ?? spawnOwner.get(id) ?? id;
			if (!seen.has(key)) {
				seen.add(key);
				result.push(key);
			}
		}
		return result;
	};
	const traces = new Map(groups.map(group => [group.id, { ...group, rowIds: rowIds(group.memberIds, false) }]));
	return { rowIds: rowIds(items.map(item => item.id), true), traces, spawns };
}
