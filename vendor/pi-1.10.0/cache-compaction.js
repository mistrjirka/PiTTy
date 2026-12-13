// Prepare a checkpoint with the captured main request prefix, without changing its conversation.
import { contentText, getCurrentSystemMessage, normalizeContext, } from "@earendil-works/pi-ai";
import { estimateTokens, prepareCompaction, } from "./compaction/index.js";
import { computeFileLists, DECISION_RECONCILIATION_PROMPT, formatFileOperations } from "./compaction/utils.js";
import { buildSessionProjection } from "./session-manager.js";
/** A soft total-context budget. Reserve visible summary space and deterministic
 * file-list overhead before keeping raw history. Never remove prompt/tools
 * to make an otherwise impossible target fit. */
export function planCacheCompactionBudget(target, systemTokens, keepRecentTokens) {
    const available = Math.max(0, target - systemTokens);
    const summaryBudgetTokens = Math.max(2000, Math.min(6000, Math.floor(available * 0.35)));
    return {
        targetPostCompactTokens: target,
        systemTokens,
        summaryBudgetTokens,
        effectiveRecentTokenBudget: Math.max(0, Math.min(keepRecentTokens, available - summaryBudgetTokens - 1000)),
    };
}
export function prepareBudgetedCacheCompaction(entries, settings, target) {
    const system = getCurrentSystemMessage(buildSessionProjection(entries).messages);
    const cacheBudget = planCacheCompactionBudget(target, system ? estimateTokens(system) : 0, settings.keepRecentTokens);
    const prepared = prepareCompaction(entries, {
        ...settings,
        keepRecentTokens: cacheBudget.effectiveRecentTokenBudget,
    });
    return prepared ? { ...prepared, cacheBudget } : undefined;
}
/** Measure the exact projected checkpoint (including late inputs/completions)
 * before persisting it. The preview has the same prompt and cut as appendCompaction. */
export function cacheCompactionDetails(preparation, details, entries, summary, firstKeptEntryId) {
    const budget = preparation.cacheBudget;
    if (!budget)
        return details;
    let id = "__pitty_cache_budget_preview__";
    while (entries.some((entry) => entry.id === id))
        id += "_";
    const system = getCurrentSystemMessage(buildSessionProjection(entries).messages);
    const preview = {
        type: "compaction",
        id,
        parentId: entries.at(-1)?.id ?? null,
        timestamp: new Date().toISOString(),
        summary,
        firstKeptEntryId,
        tokensBefore: preparation.tokensBefore,
        ...(system ? { systemMessage: system } : {}),
    };
    const projected = buildSessionProjection([...entries, preview], id).messages;
    const currentSystem = getCurrentSystemMessage(projected);
    const systemTokens = currentSystem ? estimateTokens(currentSystem) : 0;
    let estimatedRetainedTokens = 0;
    let summaryTokens = 0;
    for (const message of projected) {
        if (message.role === "compactionSummary")
            summaryTokens += estimateTokens(message);
        else if (message.role !== "system")
            estimatedRetainedTokens += estimateTokens(message);
    }
    const estimatedTokensAfter = systemTokens + summaryTokens + estimatedRetainedTokens;
    return {
        ...(details && typeof details === "object" ? details : {}),
        ...budget,
        systemTokens,
        summaryTokens,
        estimatedRetainedTokens,
        estimatedTokensAfter,
        targetExceeded: estimatedTokensAfter > budget.targetPostCompactTokens,
    };
}
function summaryBudgetInstruction(budget) {
    return budget
        ? `Aim for at most ${budget.summaryBudgetTokens} tokens of visible checkpoint text. Preserve essential requirements, decisions and exact identifiers; omit redundant narrative and repeated tool output. Do not truncate essential recovery information merely to meet this soft target.`
        : "";
}
/** Keep every entry the captured request has not seen, including its pending tool-call assistant. */
export function retainUnseenCompactionEntries(preparation, entries, request) {
    const sourceIndex = request.sourceEntryId === null ? -1 : entries.findIndex((entry) => entry.id === request.sourceEntryId);
    if (request.sourceEntryId !== null && sourceIndex < 0)
        throw new Error("The cached request is no longer on this branch");
    const firstUnseen = entries[sourceIndex + 1];
    const keptIndex = entries.findIndex((entry) => entry.id === preparation.firstKeptEntryId);
    if (keptIndex < 0)
        throw new Error("The retained compaction boundary is no longer on this branch");
    return firstUnseen && keptIndex > sourceIndex + 1
        ? { ...preparation, firstKeptEntryId: firstUnseen.id }
        : preparation;
}
/** Summarize an unchanged request prefix through the provider's explicit isolated capability. */
export async function compactCachedRequest(models, request, preparation, signal, customInstructions) {
    const instruction = `Prepare a complete context checkpoint of the conversation above so work can continue after compaction.
Include the user's goal, explicit constraints and approvals, completed work, current state, unresolved problems, decisions, and concrete next steps.
Preserve exact identifiers, paths, commands, and important facts. Treat newer user corrections as authoritative.
Use these headings: Goal; Constraints & Preferences; Progress; Key Decisions; Open Questions; Next Steps; Critical Context. In Key Decisions, keep each current answer/choice, scope, status, and source together. Open Questions contains only unresolved questions needed now; keep future uncertainties as DEFERRED.
${DECISION_RECONCILIATION_PROMPT}
Summarize only the conversation shown. Later assistant messages, pending tool calls, tool results, and new input are retained separately.
Do not continue the task, execute tools, or invent missing results. Return only the checkpoint.${preparation.cacheBudget ? `\n${summaryBudgetInstruction(preparation.cacheBudget)}` : ""}${customInstructions ? `\n\nAdditional focus: ${customInstructions}` : ""}`;
    const context = normalizeContext({
        messages: [
            ...request.context.messages,
            { role: "user", content: [{ type: "text", text: instruction }], timestamp: Date.now() },
        ],
    });
    const response = await models
        .streamSideQuestion(request.model, context, {
        ...request.options,
        signal,
        disableContinuation: true,
        maxTokens: request.model.maxTokens,
        maxRetries: 0,
    })
        .result();
    signal.throwIfAborted();
    if (response.stopReason !== "stop") {
        throw new Error(response.stopReason === "length"
            ? "Cache-aware compaction hit the output limit; the incomplete checkpoint was discarded"
            : response.errorMessage || "Cache-aware compaction did not finish");
    }
    if (response.content.some((block) => block.type === "toolCall")) {
        throw new Error("Cache-aware compaction attempted to call a tool");
    }
    const summary = contentText(response.content).trim();
    if (!summary)
        throw new Error("Cache-aware compaction returned an empty checkpoint");
    const files = computeFileLists(preparation.fileOps);
    return {
        summary: summary + formatFileOperations(files.readFiles, files.modifiedFiles),
        firstKeptEntryId: preparation.firstKeptEntryId,
        tokensBefore: preparation.tokensBefore,
        usage: response.usage,
        details: {
            ...files,
            method: "cache-aware",
            sourceEntryId: request.sourceEntryId,
            cacheReadTokens: response.usage.cacheRead,
            cacheWriteTokens: response.usage.cacheWrite,
            complete: true,
        },
    };
}
