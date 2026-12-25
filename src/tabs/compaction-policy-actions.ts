/** Runtime-owned compaction policy. Extension model files are left to their own controls. */
import { createSignal } from "solid-js";
import { writeCompactionTarget } from "../config/extension-models.ts";
import type { CacheMaintenanceMode, CompactionMethod } from "../types.ts";
import { COMPACTION_METHOD_LABELS, COMPACTION_TARGET_PRESETS, cacheMaintenanceRows, cacheMaintenanceSummary, compactionMethodRows, compactionTargetRows } from "../ui/compaction-policy.ts";
import type { ExtensionSettingRow } from "../ui/extension-settings.tsx";
import type { ExtensionModelPorts } from "./extension-model-actions.ts";

export function createCompactionPolicyActions(ports: ExtensionModelPorts, refreshExtensionModel: () => Promise<boolean>) {
  const [extensionLoaded, setExtensionLoaded] = createSignal(false);
  const clearError = () => ports.setSettingsErrors((errors) => {
    const next = { ...errors };
    delete next.compaction;
    return next;
  });
  const openSettings = async () => {
    ports.setSettingsSelectedId("compaction");
    const runtime = ports.activeRuntime();
    await ports.refreshState(runtime);
    try {
      setExtensionLoaded((await runtime.client.getCommands()).some((command) => command.name === "one-round-compaction"));
    } catch { setExtensionLoaded(false); }
    await refreshExtensionModel();
    ports.setDetailSettingSelectedId("method");
    ports.setSettingsRoute("compaction");
  };
  const rows = (): ExtensionSettingRow[] => {
    const session = ports.sessionState();
    if (ports.settingsRoute() === "compaction-method") return compactionMethodRows(session, extensionLoaded());
    if (ports.settingsRoute() === "cache-maintenance") return cacheMaintenanceRows();
    const unsupported = session?.compactionMethod === undefined ? "Requires a current Pi runtime" : undefined;
    const status = session?.cacheMaintenanceStatus;
    const detail = status?.state === "inactive" && session?.cacheMaintenance !== "off" ? status.reason : undefined;
    const cacheCapability = session?.compactionMethods?.find((item) => item.id === "cache-aware");
    const standalone = session?.compactionMethod === "cache-aware" && cacheCapability?.available === false;
    return [
      { id: "method", label: "Method", summary: session?.compactionMethod ? COMPACTION_METHOD_LABELS[session.compactionMethod] + (standalone ? " · standalone on this model" : "") : unsupported ?? "Unavailable", ...(unsupported ? { disabledReason: unsupported } : {}), ...(standalone && cacheCapability.reason ? { detail: cacheCapability.reason } : {}) },
      { id: "maintenance", label: "Before cache expiry", summary: cacheMaintenanceSummary(session), ...(unsupported ? { disabledReason: unsupported } : {}), ...(detail ? { detail } : {}) },
      ...(session?.compactionMethod === "cache-aware" ? [{
        id: "target", label: "Target after compaction",
        summary: session.cacheAwareTargetTokens === undefined ? "Requires a current Pi runtime" : `${session.cacheAwareTargetTokens.toLocaleString("en-US")} tokens · soft · global`,
        detail: "Includes system instructions, tool definitions and summary. Unseen input and intact summaries are always preserved.",
        ...(session.cacheAwareTargetTokens === undefined ? { disabledReason: "Requires a current Pi runtime" } : {}),
      }] : []),
    ];
  };
  const apply = async (id: string) => {
    if (ports.settingsBusy()) return;
    const runtime = ports.activeRuntime();
    ports.setSettingsBusy("compaction");
    clearError();
    try {
      if (id.startsWith("method:")) {
        const row = compactionMethodRows(ports.sessionState(), extensionLoaded()).find((item) => item.id === id);
        if (!row || row.disabledReason) throw new Error(row?.disabledReason ?? "Unknown compaction method");
        await runtime.client.setCompactionMethod(id.slice(7) as CompactionMethod);
        ports.setDetailSettingSelectedId("method");
      } else {
        if (!cacheMaintenanceRows().some((row) => row.id === id)) return;
        await runtime.client.setCacheMaintenance(id.slice(12) as CacheMaintenanceMode);
        ports.setDetailSettingSelectedId("maintenance");
      }
      if (!await ports.refreshState(runtime)) throw new Error("Policy saved, but the live session state could not be refreshed.");
      if (ports.activeRuntime() !== runtime) return;
      const matches = () => id.startsWith("method:")
        ? ports.sessionState()?.compactionMethod === id.slice(7)
        : ports.sessionState()?.cacheMaintenance === id.slice(12);
      // A periodic get_state may already have been in flight before the save.
      // Read once more rather than declaring success from that stale snapshot.
      if (!matches()) {
        if (!await ports.refreshState(runtime)) throw new Error("Policy saved, but the live session state could not be refreshed.");
        if (ports.activeRuntime() !== runtime) return;
        if (!matches()) throw new Error("The requested policy did not change in this session. Check the project settings or runtime.");
      }
      ports.setSettingsRoute("compaction");
    } catch (error) {
      ports.setSettingsErrors((errors) => ({ ...errors, compaction: error instanceof Error ? error.message : String(error) }));
    } finally { ports.setSettingsBusy(undefined); }
  };
  const currentTarget = () => ports.sessionState()?.compactionMethod === "cache-aware"
    ? ports.sessionState()?.cacheAwareTargetTokens ?? 40_000
    : ports.compactionModelState()?.targetPostCompactTokens ?? 40_000;
  const targetRows = () => compactionTargetRows(currentTarget(), ports.sessionState()?.compactionMethod);
	const applyCompactionTarget = async (tokens: number) => {
		if (ports.settingsBusy() || !Number.isSafeInteger(tokens) || tokens <= 0) return;
		ports.setSettingsRoute("compaction");
		ports.setDetailSettingSelectedId("target");
		ports.setSettingsBusy("compaction");
		try {
			clearError();
			if (ports.sessionState()?.compactionMethod === "cache-aware") {
				if (ports.sessionState()?.cacheAwareTargetTokens === undefined)
					throw new Error("Requires a current Pi runtime");
				const runtime = ports.activeRuntime();
				await runtime.client.setCacheAwareTargetTokens(tokens);
				await ports.refreshState(runtime);
			} else {
				await writeCompactionTarget(tokens, { cwd: ports.cwd });
				await refreshExtensionModel();
			}
		} catch (error) {
			ports.setSettingsErrors((errors) => ({ ...errors,
				compaction: error instanceof Error ? error.message : String(error),
			}));
		} finally {
			ports.setSettingsBusy(undefined);
		}
	};
  const activate = (id: string): boolean => {
    if (id.startsWith("target:")) {
      const tokens = Number(id.slice(7));
      if (COMPACTION_TARGET_PRESETS.some((value) => value === tokens)) void applyCompactionTarget(tokens);
      return true;
    }
    if (id === "target") {
      if (ports.sessionState()?.compactionMethod === "cache-aware" && ports.sessionState()?.cacheAwareTargetTokens === undefined) return true;
      ports.setDetailSettingSelectedId(`target:${currentTarget()}`);
      ports.setSettingsRoute("compaction-target");
      return true;
    }
    if (id.startsWith("method:") || id.startsWith("maintenance:")) { void apply(id); return true; }
    if (id === "method") {
      ports.setDetailSettingSelectedId("method:" + (ports.sessionState()?.compactionMethod ?? "cache-aware"));
      ports.setSettingsRoute("compaction-method");
      return true;
    }
    if (id === "maintenance") {
      ports.setDetailSettingSelectedId("maintenance:" + (ports.sessionState()?.cacheMaintenance ?? "compact"));
      ports.setSettingsRoute("cache-maintenance");
      return true;
    }
    return false;
  };
  return { openSettings, rows, targetRows, activate };
}
