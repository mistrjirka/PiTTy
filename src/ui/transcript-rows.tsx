/** Stable synthetic row identities let Solid dispose completed trace contents
 * rather than merely hiding native renderables or rebuilding the entire chat. */
import { createMemo, For, Show, type Accessor, type JSX } from "solid-js";
import type { ConversationItem } from "../types.ts";
import { preserveReferencedList } from "./list-stability.ts";
import { SpawnGroupCard, type SpawnGroup } from "./spawn-group.tsx";
import { colors } from "./theme.ts";
import { projectTranscriptRows, TURN_TRACE_ID_PREFIX } from "./turn-trace.ts";

export function TranscriptRows(props: {
	visibleItems: Accessor<ConversationItem[]>;
	spawnGroupByFirstId: Accessor<Map<string, SpawnGroup>>;
	toolExpanded: (id: string) => boolean;
	toggleTool: (id: string) => void;
	inspectTarget: (id: string) => void;
	renderItem: (id: string) => JSX.Element | null;
	now: Accessor<number>;
}) {
	const projection = createMemo(() => projectTranscriptRows(props.visibleItems(), props.spawnGroupByFirstId()));
	const topRows = createMemo<string[]>((previous) => preserveReferencedList(previous, projection().rowIds));
	const byId = createMemo(() => new Map(props.visibleItems().map(item => [item.id, item])));
	const renderBasic = (id: string): JSX.Element | null => {
		const initial = projection().spawns.get(id);
		if (!initial) return props.renderItem(id);
		const group = () => projection().spawns.get(id) ?? initial;
		const memberTools = createMemo(() => group().memberIds.map(memberId => byId().get(memberId)));
		const live = createMemo(() => memberTools().some(member =>
			member?.kind === "tool" && (member.status === "streaming" || member.status === "pending")));
		return (
			<SpawnGroupCard
				group={group()}
				expanded={props.toolExpanded(id)}
				now={live() || group().targets.some(target => target.active)
					? props.now()
					: Math.max(0, ...memberTools().map(member => member?.kind === "tool"
						? (member.endedAt ?? member.startedAt ?? member.timestamp ?? 0) : 0))}
				onToggle={props.toggleTool}
				onInspectSubagentTarget={props.inspectTarget}
				renderMember={props.renderItem}
			/>
		);
	};
	const renderRow = (id: string): JSX.Element | null => {
		if (!id.startsWith(TURN_TRACE_ID_PREFIX)) return renderBasic(id);
		const initial = projection().traces.get(id);
		if (!initial) return null;
		const trace = () => projection().traces.get(id) ?? initial;
		const expanded = createMemo(() => props.toolExpanded(id));
		const innerRows = createMemo<string[]>((previous) => preserveReferencedList(previous, trace().rowIds));
		const summary = createMemo(() => {
			const { toolCount, assistantCount, failedCount } = trace();
			return [
				toolCount ? `${toolCount} tool call${toolCount === 1 ? "" : "s"}` : "",
				assistantCount ? `${assistantCount} intermediate message${assistantCount === 1 ? "" : "s"}` : "",
				failedCount ? `${failedCount} failed` : "",
			].filter(Boolean).join(" · ");
		});
		return (
			<box id={id} flexDirection="column" marginBottom={1}>
				<box id={id + "-toggle"} flexDirection="row" height={1} flexShrink={0}
					paddingLeft={1} onMouseDown={event => {
						event.preventDefault();
						event.stopPropagation();
						props.toggleTool(id);
					}}>
					<text fg={colors.subtle} wrapMode="none" flexShrink={1} minWidth={0}>
						{`${expanded() ? "▾" : "▸"} Tool trace · ${summary()}`}
					</text>
				</box>
				<Show when={expanded()}>
					<For each={innerRows()}>{renderBasic}</For>
				</Show>
			</box>
		);
	};
	return <For each={topRows()}>{renderRow}</For>;
}
