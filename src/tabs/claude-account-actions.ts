/** Claude account selection and usage projection for the active Pi process. */
import os from "node:os";
import { type Accessor, type Setter } from "solid-js";
import type { ClaudeUsage } from "../integrations/doppelclaude-usage.ts";
import {
	resolveCswapSlot,
	type CswapSnapshot,
	type ClaudeAccountChoice,
} from "../integrations/claude-swap.ts";
import {
	resolveClaudeLaunchConfig,
	saveClaudeAccountPreference,
} from "../config/claude-account.ts";
import type { SettingsRoute } from "../ui/app-navigation.ts";
import type { Toast } from "../types.ts";
import type { ConversationTabRuntime } from "./runtime.ts";

const CLAUDE_ACCOUNT_COMMAND = "claude-account";

export interface ClaudeAccountPorts {
	activeTabId: Accessor<string>;
	activeRuntime: () => ConversationTabRuntime;
	cswapSnapshot: Accessor<CswapSnapshot | undefined>;
	claudeAccountChoice: Accessor<ClaudeAccountChoice>;
	setClaudeAccountChoice: Setter<ClaudeAccountChoice>;
	setClaudeUsage: Setter<ClaudeUsage | undefined>;
	setClaudeHint: Setter<string | undefined>;
	setSettingsRoute: Setter<SettingsRoute>;
	toast: (text: string, tone: Toast["tone"], durationMs?: number) => void;
}

export interface ClaudeAccountActions {
	claudeEffectiveSlot: () => number | undefined;
	applyCswapUsage: (snapshot: CswapSnapshot) => void;
	chooseClaudeAccount: (choice: ClaudeAccountChoice) => Promise<void>;
}

export function createClaudeAccountActions(
	ports: ClaudeAccountPorts,
): ClaudeAccountActions {
	const claudeEffectiveSlot = () => {
		const snapshot = ports.cswapSnapshot();
		return snapshot
			? resolveCswapSlot(
					ports.claudeAccountChoice(),
					snapshot,
					ports.activeRuntime().client.getClaudeConfigDir(),
					os.homedir(),
				)
			: undefined;
	};
	const applyCswapUsage = (snapshot: CswapSnapshot): void => {
		const slot = claudeEffectiveSlot();
		const account = snapshot.accounts.find((item) => item.number === slot);
		if (account?.usage) {
			ports.setClaudeUsage(account.usage);
			ports.setClaudeHint(undefined);
		} else if (account?.lastGood) {
			// cswap keeps the last fetched usage when the account needs a
			// relogin; show it marked stale instead of claiming expiry. The
			// model itself can still work through Pi's own credentials.
			ports.setClaudeUsage({
				...account.lastGood.usage,
				staleAgeSeconds: account.lastGood.ageSeconds,
			});
			ports.setClaudeHint(undefined);
		} else {
			ports.setClaudeUsage(undefined);
			ports.setClaudeHint(account ? "usage unavailable" : undefined);
		}
	};
	/** pi-doppelclaude reports success or failure itself through a notification. */
	const switchActiveTab = async (configDir: string | undefined): Promise<boolean> => {
		const { client } = ports.activeRuntime();
		const commands = await client.getCommands();
		if (!commands.some((command) => command.name === CLAUDE_ACCOUNT_COMMAND)) return false;
		// Without a pinned slot the tab follows PiTTy's own environment.
		const target = configDir ?? (process.env.CLAUDE_CONFIG_DIR || "default");
		await client.prompt(`/${CLAUDE_ACCOUNT_COMMAND} ${target}`);
		return true;
	};
	const chooseClaudeAccount = async (choice: ClaudeAccountChoice): Promise<void> => {
		try {
			const resolved = resolveClaudeLaunchConfig(choice);
			if (resolved.error) {
				ports.toast(resolved.error, "warning", 8000);
				return;
			}
			saveClaudeAccountPreference(choice);
			ports.setClaudeAccountChoice(choice);
			ports.setSettingsRoute("root");
			const switched = await switchActiveTab(resolved.configDir);
			// When the tab switches, pi-doppelclaude's own notification reports that result.
			ports.toast(
				switched
					? "Claude account selected for new tabs."
					: "Claude account selected for new tabs. This tab needs pi-doppelclaude 0.14.27+ to switch.",
				"info",
				7000,
			);
		} catch (error) {
			ports.toast(
				error instanceof Error ? error.message : String(error),
				"error",
			);
		}
	};

	return { claudeEffectiveSlot, applyCswapUsage, chooseClaudeAccount };
}
