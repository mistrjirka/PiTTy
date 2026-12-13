/** Transcript viewport, incremental history, and theme redraw position. */
import type { Renderable, ScrollBoxRenderable } from "@opentui/core";
import { batch, type Accessor } from "solid-js";
import type { AppSignals } from "../state/app-signals.ts";
import {
	INITIAL_MESSAGE_WINDOW,
	initialMessageWindowStart,
	loadOlderMessageWindowStart,
	MAX_LIVE_MESSAGE_WINDOW,
	MESSAGE_LOAD_BATCH,
	trimMessageWindowStart,
} from "../ui/message-window.ts";
import type { ConversationTabRuntime } from "./runtime.ts";
import type { ThemeViewportSnapshot } from "./settings-mutations.ts";

const HISTORY_LOAD_THRESHOLD = 6;

export interface AppTranscriptScrollPorts {
	signals: AppSignals;
	getScroll: () => ScrollBoxRenderable | undefined;
	getSubagentScroll: () => ScrollBoxRenderable | undefined;
	dimensions: Accessor<{ width: number; height: number }>;
	inspectSubagent: () => boolean;
	activeRuntime: () => ConversationTabRuntime;
	activeTabId: Accessor<string>;
	isRuntimeActive: (id: string) => boolean;
}
export interface AppTranscriptScroll {
	updateScrollPosition: (loadOlderAtTop?: boolean) => void;
	captureThemeViewport: () => ThemeViewportSnapshot;
	restoreThemeViewport: (snapshot: ThemeViewportSnapshot) => void;
	scrollToBottom: () => void;
	resetMessageWindow: (count?: number) => void;
	trimMessageWindowIfFollowingLatest: () => void;
	loadOlderMessages: () => void;
}

export function createAppTranscriptScroll(
	ports: AppTranscriptScrollPorts,
): AppTranscriptScroll {
	const { dimensions, inspectSubagent, activeRuntime, activeTabId } = ports;
	const tabRuntimeIsActive = ports.isRuntimeActive;
	const {
		showJumpLatest: [showJumpLatest, setShowJumpLatest],
		messageWindowStart: [messageWindowStart, setMessageWindowStart],
	} = ports.signals;
	let pendingLoad: {
		runtime: ConversationTabRuntime;
		tabId: string;
		sessionId: string | undefined;
		scroll: ScrollBoxRenderable;
	} | undefined;
	let releaseHistoryAnchor: (() => void) | undefined;
	const cancelHistoryLoad = () => {
		pendingLoad = undefined;
		releaseHistoryAnchor?.();
		releaseHistoryAnchor = undefined;
	};
	const updateScrollPosition = (loadOlderAtTop = false) => {
		const scroll = ports.getScroll();
		// Hiding the parent transcript does not mean the user returned to its tail.
		if (!scroll || inspectSubagent()) return;
		if (pendingLoad) {
			if (pendingLoad.runtime === activeRuntime() && pendingLoad.tabId === activeTabId() &&
				pendingLoad.sessionId === activeRuntime().sessionState?.sessionId && pendingLoad.scroll === scroll) return;
			cancelHistoryLoad();
		}
		const viewportHeight = Math.max(
			1,
			scroll.viewport.height || scroll.height || dimensions().height - 8,
		);
		const maxTop = Math.max(0, scroll.scrollHeight - viewportHeight);
		const browsing = scroll.scrollTop < maxTop;
		// Offset changes cover the scrollbar as well as wheel/keyboard scrolling.
		// Explicit upward input also works when folding leaves no scroll range.
		if ((scroll.scrollTop < maxTop || loadOlderAtTop) &&
			scroll.scrollTop <= HISTORY_LOAD_THRESHOLD && messageWindowStart() > 0) {
			loadOlderMessages();
			return;
		}
		if (browsing || loadOlderAtTop) setShowJumpLatest(true);
		else if (showJumpLatest()) scrollToBottom();
	};

	const captureThemeViewport = (): ThemeViewportSnapshot => ({
		mainTop: ports.getScroll()?.scrollTop,
		subagentTop: ports.getSubagentScroll()?.scrollTop,
	});
	const restoreThemeViewport = (snapshot: ThemeViewportSnapshot) => {
		queueMicrotask(() =>
			queueMicrotask(() =>
				setTimeout(() => {
					if (snapshot.mainTop !== undefined)
						ports.getScroll()?.scrollTo({ x: 0, y: snapshot.mainTop });
					if (snapshot.subagentTop !== undefined)
						ports
							.getSubagentScroll()
							?.scrollTo({ x: 0, y: snapshot.subagentTop });
					updateScrollPosition();
				}, 0),
			),
		);
	};

	const scrollToBottom = () => {
		cancelHistoryLoad();
		batch(() => {
			setMessageWindowStart((current) =>
				trimMessageWindowStart(activeRuntime().conversation.items.length, current),
			);
			setShowJumpLatest(false);
		});
		ports.getScroll()?.scrollTo({ x: 0, y: Number.MAX_SAFE_INTEGER });
	};

	const resetMessageWindow = (
		totalItems = activeRuntime().conversation.items.length,
	) => {
		cancelHistoryLoad();
		batch(() => {
			setMessageWindowStart(initialMessageWindowStart(totalItems, INITIAL_MESSAGE_WINDOW));
			setShowJumpLatest(false);
		});
	};

	const trimMessageWindowIfFollowingLatest = () => {
		if (showJumpLatest() || inspectSubagent()) return;
		setMessageWindowStart((current) =>
			trimMessageWindowStart(
				activeRuntime().conversation.items.length,
				current,
				MAX_LIVE_MESSAGE_WINDOW,
			),
		);
	};

	const loadOlderMessages = () => {
		if (pendingLoad) return;
		const current = messageWindowStart();
		if (current <= 0) return;
		const scroll = ports.getScroll();
		const capturedRuntime = activeRuntime();
		const capturedTabId = activeTabId();
		const capturedSessionId = capturedRuntime.sessionState?.sessionId;
		cancelHistoryLoad();
		if (scroll) {
			const itemIds = new Set(capturedRuntime.conversation.items.slice(current).map(item => item.id));
			const viewportTop = scroll.viewport.y;
			const viewportBottom = viewportTop + scroll.viewport.height;
			const visible = (row: Renderable) => row.visible && row.height > 0 &&
				row.y + row.height > viewportTop && row.y < viewportBottom;
			const rows = scroll.getChildren().filter(row => row.id !== "history-window-info");
			const findAnchor = (children: Renderable[]): Renderable | undefined => {
				for (const row of children) {
					if (!visible(row)) continue;
					if (itemIds.has(row.id)) return row;
					// An expanded trace can grow inside the same outer row. Anchor
					// its visible message, not the trace header above the new tools.
					const message = findAnchor(row.getChildren());
					if (message) return message;
					// Collapsed trace/spawn rows have no mounted item descendants.
					if (row.findDescendantById(row.id + "-toggle")) return row;
				}
				return undefined;
			};
			const firstVisible = findAnchor(rows) ?? rows.find(visible);
			// The native anchor also survives delayed code-highlight height changes.
			// Keep it while reading history; another load, a reset or returning to the
			// latest messages releases it. User scrolling moves the anchor naturally.
			if (firstVisible) releaseHistoryAnchor = scroll.anchor(firstVisible);
			pendingLoad = { runtime: capturedRuntime, tabId: capturedTabId, sessionId: capturedSessionId, scroll };
		}
		const pending = pendingLoad;
		batch(() => {
			// Protect the newly loaded history before the next RPC event arrives.
			setShowJumpLatest(true);
			setMessageWindowStart(loadOlderMessageWindowStart(current, MESSAGE_LOAD_BATCH));
		});
		if (!scroll) return;
		// OpenTUI's next layout, rather than a microtask count, settles the prepend.
		scroll.afterLayout(() => {
			if (pendingLoad !== pending) return;
			if (!tabRuntimeIsActive(capturedTabId) || activeRuntime() !== capturedRuntime ||
				capturedRuntime.sessionState?.sessionId !== capturedSessionId || ports.getScroll() !== scroll) {
				cancelHistoryLoad();
				return;
			}
			pendingLoad = undefined;
		});
	};

	return {
		updateScrollPosition,
		captureThemeViewport,
		restoreThemeViewport,
		scrollToBottom,
		resetMessageWindow,
		trimMessageWindowIfFollowingLatest,
		loadOlderMessages,
	};
}
