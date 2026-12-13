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
 * A new user message or successful final answer closes preceding tool runs.
 * Preserve all prose, errors, notices and unfinished tools in their original
 * positions. A clipped history window may begin partway through a run; its
 * closing boundary and right edge still identify the same trace.
 */
export function completedTurnTraces(items: readonly ConversationItem[]): TurnTrace[] {
	const traces: TurnTrace[] = [];
	let segments: ToolItem[][] = [];
	let segment: ToolItem[] = [];
	const flush = () => {
		if (segment.length) segments.push(segment);
		segment = [];
	};
	const close = (boundaryId: string) => {
		flush();
		for (const part of segments) {
			const last = part.at(-1)!;
			traces.push({
				// Later answers cannot change a trace already closed by a user.
				id: TURN_TRACE_ID_PREFIX + boundaryId + ":" + last.id,
				memberIds: part.map(row => row.id),
				toolCount: part.length,
				failedCount: part.filter(row => row.isError || row.status === "error").length,
			});
		}
		segments = [];
	};
	for (const item of items) {
		if (item.kind === "user") {
			close(item.id);
			continue;
		}
		if (item.kind === "assistant") {
			if (item.status === "done" && item.stopReason === "stop" &&
				!item.errorMessage && item.text.trim()) {
				close(item.id);
			} else {
				// Prose and interrupted responses stay visible. A later user can
				// still close the completed tools preceding them.
				flush();
			}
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
