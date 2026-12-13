/**
 * Shared utilities for compaction and branch summarization.
 */
import { contentText } from "@earendil-works/pi-ai";
import { sliceHead } from "../tools/truncate.js";
export function createFileOps() {
    return {
        read: new Set(),
        written: new Set(),
        edited: new Set(),
    };
}
/**
 * Extract file operations from tool calls in an assistant message, or from the nested calls
 * recorded on a tool result.
 */
export function extractFileOpsFromMessage(message, fileOps) {
    if (message.role === "toolResult") {
        // Calls made from codemode scripts are recorded on the script's result.
        for (const call of message.nestedCalls?.calls ?? [])
            addFileOp(call.name, call.arguments, fileOps);
        return;
    }
    if (message.role !== "assistant")
        return;
    if (!("content" in message) || !Array.isArray(message.content))
        return;
    for (const block of message.content) {
        if (typeof block !== "object" || block === null)
            continue;
        if (!("type" in block) || block.type !== "toolCall")
            continue;
        if (!("arguments" in block) || !("name" in block))
            continue;
        addFileOp(block.name, block.arguments, fileOps);
    }
}
function addFileOp(toolName, args, fileOps) {
    const path = typeof args?.path === "string" ? args.path : undefined;
    if (!path)
        return;
    switch (toolName) {
        case "read":
            fileOps.read.add(path);
            break;
        case "write":
            fileOps.written.add(path);
            break;
        case "edit":
            fileOps.edited.add(path);
            break;
    }
}
/**
 * Compute final file lists from file operations.
 * Returns readFiles (files only read, not modified) and modifiedFiles.
 */
export function computeFileLists(fileOps) {
    const modified = new Set([...fileOps.edited, ...fileOps.written]);
    const readOnly = [...fileOps.read].filter((f) => !modified.has(f)).sort();
    const modifiedFiles = [...modified].sort();
    return { readFiles: readOnly, modifiedFiles };
}
/**
 * Format file operations as XML tags for summary.
 */
export function formatFileOperations(readFiles, modifiedFiles) {
    const sections = [];
    if (readFiles.length > 0) {
        sections.push(`<read-files>\n${readFiles.join("\n")}\n</read-files>`);
    }
    if (modifiedFiles.length > 0) {
        sections.push(`<modified-files>\n${modifiedFiles.join("\n")}\n</modified-files>`);
    }
    if (sections.length === 0)
        return "";
    return `\n\n${sections.join("\n\n")}`;
}
// ============================================================================
// Message Serialization
// ============================================================================
/** Maximum characters for a tool result in serialized summaries. */
const TOOL_RESULT_MAX_CHARS = 2000;
/**
 * Truncate text to a maximum character length for summarization.
 * Keeps the beginning and appends a truncation marker.
 */
function truncateForSummary(text, maxChars) {
    if (text.length <= maxChars)
        return text;
    const truncatedChars = text.length - maxChars;
    return `${sliceHead(text, maxChars)}\n\n[... ${truncatedChars} more characters truncated]`;
}
/**
 * Serialize LLM messages to text for summarization.
 * This prevents the model from treating it as a conversation to continue.
 * Call convertToLlm() first to handle custom message types.
 *
 * Tool results are truncated to keep the summarization request within
 * reasonable token budgets. Full content is not needed for summarization.
 *
 * Thinking is omitted. Providers return summaries of the real reasoning, and
 * replayed thinking is often not part of the model's live context: for example,
 * a block that does not match its request is dropped. Including it can make the
 * summarization request larger than the context it summarizes. Visible text,
 * tool calls, and tool results record what happened.
 */
export function serializeConversation(messages) {
    const parts = [];
    for (const msg of messages) {
        if (msg.role === "user") {
            const content = contentText(msg.content, "");
            if (content)
                parts.push(`[User]: ${content}\n[Source: user@${msg.timestamp}]`);
        }
        else if (msg.role === "assistant") {
            const toolCalls = [];
            for (const block of msg.content) {
                if (block.type === "toolCall") {
                    const args = block.arguments;
                    const argsStr = Object.entries(args)
                        .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
                        .join(", ");
                    toolCalls.push(`${block.name}(${argsStr})`);
                }
            }
            if (msg.content.some((block) => block.type === "text")) {
                parts.push(`[Assistant]: ${contentText(msg.content)}`);
            }
            if (toolCalls.length > 0) {
                parts.push(`[Assistant tool calls]: ${toolCalls.join("; ")}`);
            }
        }
        else if (msg.role === "toolResult") {
            const content = contentText(msg.content, "");
            if (content) {
                parts.push(`[Tool result]: ${truncateForSummary(content, TOOL_RESULT_MAX_CHARS)}`);
            }
        }
    }
    return parts.join("\n\n");
}
// ============================================================================
// Summarization System Prompt
// ============================================================================
export const DECISION_RECONCILIATION_PROMPT = `Before writing the checkpoint, reconcile each prior open question, blocker, approval request, and next action with later user answers and corrections. A previous summary is fallible historical evidence, not a requirement to keep obsolete questions.
Keep the current decision or answer, its scope, and its source together. Use supplied message/session IDs or timestamps when available. Otherwise retain a short exact quote and say that the original locator is unavailable. Never invent a source ID.
Track material question status as ANSWERED, OPEN, DEFERRED, or SUPERSEDED. Carry a still-relevant answer through repeated compaction even after its original turn leaves recent context. An answered question must not also appear as a blocker or request for another confirmation.
Only a genuinely unanswered question needed for currently authorized work is an active blocker. Work excluded, deferred, or assigned to someone else may have future uncertainties; mark those DEFERRED with the condition that makes them relevant.
Match an answer to the exact question and scope it answers. Keep storage choice, deployment/runtime environment, timing, and ownership distinct. A correction can reject a question's premise without answering its alternatives. Resolve short replies from the adjacent assistant proposal only when the reply clearly selects an alternative. For example, 'use the local JSON file; someone else handles migration' settles storage and migration ownership, but does NOT settle where a later demo runs. Keep that demo environment unknown and DEFERRED when it is outside current local-only work; never rename it as an answered local-preview question. Keep ambiguity explicit and do not silently drop unrelated open questions.
When a later user choice changes the same decision, keep the current value and mark the older value superseded where needed to prevent repetition. Check that decisions, question statuses, the continuation anchor, remaining actions, and unknowns agree. Newer retained raw dialogue overrides the checkpoint.`;
export const SUMMARIZATION_SYSTEM_PROMPT = `You are a context summarization assistant. Your task is to read a conversation between a user and an AI assistant, then produce a structured summary following the exact format specified.

Do NOT continue the conversation. Do NOT respond to any questions in the conversation. ONLY output the structured summary.

${DECISION_RECONCILIATION_PROMPT}`;
