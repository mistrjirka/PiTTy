/** Defer huge, persisted tool-result snapshots until code that needs them accesses state.
 * Store only the byte offset of the JSON string. The on-disk JSONL file is
 * authoritative and is not rewritten to remove content.
 */
import { closeSync, openSync, readSync } from "node:fs";
const MIN_DEFERRED_STATE_BYTES = 16 * 1024;
const deferredStateByDetails = new WeakMap();
export function deferredStateForDetails(details) {
    return deferredStateByDetails.get(details);
}
/** Locate the value of details.state without examining parsed tool contents. */
export function largeDetailsStateRange(line, minBytes = MIN_DEFERRED_STATE_BYTES) {
    if (line.length < minBytes || !line.includes('"details"'))
        return undefined;
    const detailsIndex = line.indexOf('"details"');
    const stateKeyIndex = line.indexOf('"state"', detailsIndex + 9);
    if (stateKeyIndex < 0)
        return undefined;
    let opening = stateKeyIndex + '"state"'.length;
    while (line[opening] === " " || line[opening] === "\t")
        opening++;
    if (line[opening] !== ":")
        return undefined;
    opening++;
    while (line[opening] === " " || line[opening] === "\t")
        opening++;
    if (line[opening] !== '"')
        return undefined;
    let closing = opening + 1;
    while (true) {
        closing = line.indexOf('"', closing);
        if (closing < 0)
            return undefined;
        let backslashes = 0;
        for (let i = closing - 1; i > opening && line[i] === "\\"; i--)
            backslashes++;
        if ((backslashes & 1) === 0)
            break;
        closing++;
    }
    if (closing - opening < minBytes)
        return undefined;
    return { start: opening, end: closing + 1 };
}
function readDeferredState(ref) {
    if (ref.override !== undefined)
        return ref.override;
    const fd = openSync(ref.path, "r");
    try {
        const buffer = Buffer.allocUnsafe(ref.length);
        let total = 0;
        while (total < buffer.length) {
            const count = readSync(fd, buffer, total, buffer.length - total, ref.offset + total);
            if (count === 0)
                throw new Error("Session state snapshot was truncated or replaced.");
            total += count;
        }
        const value = JSON.parse(buffer.toString("utf8"));
        if (typeof value !== "string")
            throw new Error("Session state snapshot is not a string.");
        return value;
    }
    finally {
        closeSync(fd);
    }
}
/** Parsed session entries are a disk trust boundary, including deferred completion records. */
function toolResultFromEntry(entry) {
    const record = entry;
    const result = record.type === "tool_completion" ? record.result : record.type === "message" ? record.message : undefined;
    if (!result || typeof result !== "object" || Array.isArray(result))
        return undefined;
    const value = result;
    return record.type === "tool_completion" || value.role === "toolResult" ? value : undefined;
}
/**
 * Offload new large tool-result snapshots after the entry has been durably
 * appended. The entry is shared with the live agent history, so replacing the
 * property on the original details object releases the snapshot in both places.
 * Failed optimization must not undo a successful append.
 */
export function deferAppendedSessionState(entry, path, lineOffset) {
    const record = entry;
    const result = toolResultFromEntry(entry);
    if (!result || (record.type === "tool_completion" ? record.toolName : result.toolName) !== "code")
        return;
    const details = result.details;
    if (!details || typeof details !== "object" || Array.isArray(details))
        return;
    const typed = details;
    if (typeof typed.state !== "string" || typed.state.length < MIN_DEFERRED_STATE_BYTES)
        return;
    try {
        const text = JSON.stringify(entry);
        const range = largeDetailsStateRange(text);
        if (!range)
            return;
        const reference = {
            path,
            offset: lineOffset + Buffer.byteLength(text.slice(0, range.start)),
            length: Buffer.byteLength(text.slice(range.start, range.end)),
        };
        installDeferredStateGetter(details, reference);
    }
    catch {
        // The entry is already persisted. Keep the in-memory state if optimization
        // fails rather than throwing after a successful disk write.
    }
}
function installDeferredStateGetter(details, reference) {
    Object.defineProperty(details, "state", {
        configurable: true,
        enumerable: true,
        get: () => readDeferredState(reference),
        set: (next) => {
            reference.override = next;
        },
    });
    deferredStateByDetails.set(details, reference);
}
/** Preserve the full entry contract while keeping a large state off-heap. */
export function parseDeferredSessionEntry(line, filePath, byteOffset) {
    const range = largeDetailsStateRange(line);
    if (!range) {
        try {
            return JSON.parse(line);
        }
        catch {
            return null;
        }
    }
    let parsed;
    try {
        parsed = JSON.parse(`${line.slice(0, range.start)}""${line.slice(range.end)}`);
    }
    catch {
        try {
            return JSON.parse(line);
        }
        catch {
            return null;
        }
    }
    if (!parsed || typeof parsed !== "object")
        return parsed;
    const result = toolResultFromEntry(parsed);
    const details = result?.details;
    if (!details || typeof details !== "object" || Array.isArray(details)) {
        try {
            return JSON.parse(line);
        }
        catch {
            return null;
        }
    }
    const typedDetails = details;
    if (typedDetails.state !== "") {
        try {
            return JSON.parse(line);
        }
        catch {
            return null;
        }
    }
    const reference = {
        path: filePath,
        offset: byteOffset + Buffer.byteLength(line.slice(0, range.start)),
        length: Buffer.byteLength(line.slice(range.start, range.end)),
    };
    installDeferredStateGetter(typedDetails, reference);
    return parsed;
}

// A disposable index contains byte ranges only. The session remains authoritative.
// Validate an exact file generation before and after the positional reads. Never
// extrapolate old ranges to a file changed by another writer.
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { getAgentDir } from "../config.js";

const indexes = new WeakMap();
const minimumFile = 16 * 1024 * 1024;
const hash = text => createHash("sha256").update(text).digest("hex");
function indexPath(path) {
    return join(getAgentDir(), "cache", "pitty-session-v1", hash(path) + ".json");
}
function generation(stat) {
    return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
}
function saveIndex(index) {
    const { path, stamp, ranges } = index;
    const dest = indexPath(path);
    const tmp = dest + "." + randomUUID();
    try {
        const payload = JSON.stringify([stamp, ranges]);
        if (payload.length > 4 * 1024 * 1024) return;
        mkdirSync(dirname(dest), { recursive: true, mode: 0o700 });
        writeFileSync(tmp, hash(payload) + "\n" + payload, { flag: "wx", mode: 0o600 });
        renameSync(tmp, dest);
    } catch {
        try { unlinkSync(tmp); } catch {}
    }
}

function reference(entry) {
    return deferredStateForDetails(toolResultFromEntry(entry)?.details);
}

export function recordIndex(path, entries, before) {
    if (before.size < minimumFile) return;
    try {
        const stamp = generation(before);
        if (stamp !== generation(statSync(path, { bigint: true }))) return;
        const ranges = [];
        for (const entry of entries) {
            const ref = reference(entry);
            if (ref) ranges.push([ref.offset, ref.length]);
        }
        if (!ranges.length) return;
        const index = { path, stamp, ranges };
        indexes.set(entries, index);
        saveIndex(index);
    } catch { /* An index failure must never affect session loading. */ }
}

export function trackAppendedState(path, entries, before, entry, appended) {
    const index = indexes.get(entries);
    if (!index || !before || index.path !== path) return;
    try {
        if (generation(before) !== index.stamp) {
            indexes.delete(entries);
            return;
        }
        const after = statSync(path, { bigint: true });
        if (after.dev !== before.dev || after.ino !== before.ino || after.size !== before.size + BigInt(appended)) return;
        const ref = reference(entry);
        if (ref && ref.path === path && ref.offset >= Number(before.size) && ref.offset + ref.length <= Number(after.size))
            index.ranges.push([ref.offset, ref.length]);
        index.stamp = generation(after);
        if (!index.timer) {
            index.timer = setTimeout(() => {
                index.timer = undefined;
                saveIndex(index);
            }, 250);
            index.timer.unref();
        }
    } catch { indexes.delete(entries); }
}

export function loadIndexedEntries(path, fd, before) {
    if (before.size < minimumFile) return;
    try {
        const dest = indexPath(path);
        if (statSync(dest).size > 4 * 1024 * 1024 + 65) return;
        const data = readFileSync(dest, "utf8");
        const payload = data.slice(65);
        if (hash(payload) !== data.slice(0, 64)) return;
        const [stamp, ranges] = JSON.parse(payload);
        if (generation(before) !== stamp || !Array.isArray(ranges) || !ranges.length) return;
        const size = Number(before.size);
        const entries = [];
        let offset = 0, prefix = "", pending;
        // Keep the opening and closing quotes, skipping only the string body.
        // Each read contains the suffix of one state row and the prefix of the next.
        for (let i = 0; i <= ranges.length; i++) {
            const last = i === ranges.length;
            const [start, length] = last ? [size, 0] : ranges[i];
            if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) ||
                start < offset || (!last && (length < 2 || start + length > size))) return;
            const bytes = start - offset + (last ? 0 : 1);
            if (bytes > 32 * 1024 * 1024) return;
            const buf = Buffer.allocUnsafe(bytes);
            let n = 0;
            while (n < bytes) {
                const count = readSync(fd, buf, n, bytes - n, offset + n);
                if (!count) return;
                n += count;
            }
            if ((pending && buf[0] !== 34) || (!last && buf[bytes - 1] !== 34)) return;
            const lines = buf.toString("utf8").split("\n");
            if (pending) {
                if (lines.length < 2) return;
                const entry = JSON.parse(prefix + lines.shift());
                const details = toolResultFromEntry(entry)?.details;
                if (details?.state !== "") return;
                installDeferredStateGetter(details, pending);
                entries.push(entry);
            }
            prefix = lines.pop();
            for (const line of lines) if (line.trim()) entries.push(JSON.parse(line));
            if (last) {
                if (prefix !== "") return;
            } else {
                pending = { path, offset: start, length };
                offset = start + length - 1;
            }
        }
        if (entries[0]?.type !== "session" || typeof entries[0].id !== "string" ||
            generation(statSync(path, { bigint: true })) !== stamp) return;
        indexes.set(entries, { path, stamp, ranges });
        return entries;
    } catch { /* Miss, torn cache or unsupported layout. Fall back to the full parser. */ }
}
