/** Compact snapshots without changing their semantics.
 * Old sessions stored plain JSON. Both formats remain readable.
 */
import { gzipSync, gunzipSync, constants as zlibConstants } from "node:zlib";
const GZIP_MARKER = "pi-code-tool:gzip-v1:";
const MIN_COMPRESS_BYTES = 4 * 1024;
const MAX_DECOMPRESSED_BYTES = 512 * 1024 * 1024;
/** Compress large snapshots before they are persisted as tool-result details. */
export function encodeSessionState(json) {
    if (Buffer.byteLength(json, "utf8") < MIN_COMPRESS_BYTES)
        return json;
    return GZIP_MARKER + gzipSync(Buffer.from(json, "utf8"), {
        level: zlibConstants.Z_BEST_SPEED,
    }).toString("base64");
}
/** Accept both historical plain JSON and new compressed snapshots. */
export function decodeSessionState(value, resolveCheckpoint) {
    if (value.startsWith('pi-code-tool:sidecar-v1:')) {
        if (!resolveCheckpoint)
            throw new Error('Python checkpoint is stored in this session’s code-state directory. Open with a compatible managed runtime and matching directory, or reset explicitly.');
        value = resolveCheckpoint(value);
        if (value.startsWith('pi-code-tool:sidecar-v1:'))
            throw new Error('Nested Python checkpoint reference is invalid.');
    }
    if (value.startsWith('pi-code-tool:pruned-v1:'))
        throw new Error('This Python restore point was retired after compaction. Earlier messages remain available. Use reset=true to start a new Python state explicitly.');
    if (!value.startsWith(GZIP_MARKER))
        return value;
    const bytes = Buffer.from(value.slice(GZIP_MARKER.length), "base64");
    return gunzipSync(bytes, { maxOutputLength: MAX_DECOMPRESSED_BYTES }).toString("utf8");
}
