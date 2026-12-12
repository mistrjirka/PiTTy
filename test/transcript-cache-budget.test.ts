import { afterEach, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { ByteBoundedCache, estimateParsedBytes } from "../src/subagents/byte-bounded-cache.ts";
import { readRecords } from "../src/subagents/transcript-reader-records.ts";
import { transcriptRecordCache, MAX_TRANSCRIPT_RECORD_CACHE_BYTES } from "../src/subagents/transcript-records.ts";
import { readProfiledStreamEvents, profiledStreamCache, MAX_PROFILED_STREAM_CACHE_BYTES } from "../src/subagents/transcript-stream-events.ts";
import type { SubagentRun } from "../src/types.ts";

const roots: string[] = [];
function folder() {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "pitty-transcript-budget-"));
	roots.push(root);
	return root;
}
afterEach(() => {
	transcriptRecordCache.clear();
	profiledStreamCache.clear();
	for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

test("byte-bounded LRU preserves hot entries and rejects oversized values without evicting others", () => {
	const cache = new ByteBoundedCache<string>(1024, 3);
	cache.set("a", "a", 220);
	cache.set("b", "b", 220);
	cache.set("c", "c", 220);
	expect(cache.size).toBe(3);
	expect(cache.get("a")).toBe("a");
	cache.set("d", "d", 220);
	expect(cache.get("b")).toBeUndefined();
	expect(cache.get("a")).toBe("a");
	expect(cache.size).toBe(3);
	expect(cache.estimatedBytes).toBeLessThanOrEqual(1024);
	cache.set("huge", "huge", 1024);
	expect(cache.get("huge")).toBeUndefined();
	expect(cache.size).toBe(3);
	cache.set("a", "new", 800);
	expect(cache.get("a")).toBe("new");
	expect(cache.size).toBe(1);
	expect(cache.delete("a")).toBe(true);
	expect(cache.estimatedBytes).toBe(0);
	cache.set("c", "c", 20);
	cache.clear();
	expect(cache.estimatedBytes).toBe(0);
	expect(cache.size).toBe(0);
});

test("estimator charges string data, object metadata and array members, without serializing", () => {
	expect(estimateParsedBytes({ text: "x".repeat(1000), objects: [{ n: 1 }] }, 10000)).toBeGreaterThan(2000);
	expect(estimateParsedBytes("x".repeat(10000), 1000)).toBe(Infinity);
});

test("legacy transcript cache evicts by bytes, reads evicted history exactly, and preserves hot entries", () => {
	const root = folder();
	const payload = "x".repeat(5 * 1024 * 1024);
	const runs = Array.from({ length: 4 }, (_, i): SubagentRun => {
		const transcriptPath = path.join(root, i + ".jsonl");
		fs.writeFileSync(transcriptPath, JSON.stringify({ recordType: "message", role: "assistant", id: "m"+i, text: payload + i }) + "\n");
		return { runId: "r"+i, state: "completed", mode: "single", steps: [], transcriptPath };
	});
	const first = readRecords(runs[0]!);
	readRecords(runs[1]!);
	readRecords(runs[2]!);
	expect(readRecords(runs[0]!)).toBe(first);
	readRecords(runs[3]!);
	expect(transcriptRecordCache.estimatedBytes).toBeLessThanOrEqual(MAX_TRANSCRIPT_RECORD_CACHE_BYTES);
	expect(transcriptRecordCache.size).toBe(3);
	expect(transcriptRecordCache.get(runs[1]!.transcriptPath!)).toBeUndefined();
	expect(readRecords(runs[0]!)).toBe(first);
	expect(readRecords(runs[1]!)[0]?.record.text).toBe(payload + 1);
	// A single record larger than the budget remains readable but is not cached.
	const huge = { ...runs[0]!, transcriptPath: path.join(root, "large.jsonl") };
	const hugeText = "y".repeat(17 * 1024 * 1024);
	fs.writeFileSync(huge.transcriptPath!, JSON.stringify({ id: "huge", text: hugeText }) + "\n");
	expect(readRecords(huge)[0]?.record.text).toBe(hugeText);
	expect(transcriptRecordCache.get(huge.transcriptPath!)).toBeUndefined();
	expect(transcriptRecordCache.estimatedBytes).toBeLessThanOrEqual(MAX_TRANSCRIPT_RECORD_CACHE_BYTES);
});

test("profiled stream cache retains warm events under its byte budget and reloads evictions", () => {
	const root = folder();
	const text = "s".repeat(1536 * 1024);
	const files = Array.from({ length: 6 }, (_, i) => {
		const file = path.join(root, i + ".jsonl");
		fs.writeFileSync(file, JSON.stringify({ v: 1, seq: 1, kind: "text", runId: "r"+i, text }) + "\n");
		return file;
	});
	const hot = readProfiledStreamEvents(files[0]);
	for (const file of files.slice(1,5)) readProfiledStreamEvents(file);
	expect(readProfiledStreamEvents(files[0])).toBe(hot);
	readProfiledStreamEvents(files[5]);
	expect(profiledStreamCache.estimatedBytes).toBeLessThanOrEqual(MAX_PROFILED_STREAM_CACHE_BYTES);
	expect(profiledStreamCache.size).toBe(5);
	expect(profiledStreamCache.get(files[1]!)).toBeUndefined();
	expect(readProfiledStreamEvents(files[0])).toBe(hot);
	expect(readProfiledStreamEvents(files[1])[0]?.text).toBe(text);
});

test("same-size same-mtime rewrites invalidate both caches", () => {
	const root = folder();
	const file = path.join(root, "rewrite.jsonl");
	const run: SubagentRun = { runId: "r", state: "completed", mode: "single", steps: [], transcriptPath: file };
	const frozen = new Date(1700000000000);
	const write = (value: string) => {
		fs.writeFileSync(file, JSON.stringify({ v:1, seq:1, kind:"text", text:value }) + "\n");
		fs.utimesSync(file, frozen, frozen);
	};
	write("before");
	const first = readRecords(run);
	const events = readProfiledStreamEvents(file);
	expect(readRecords(run)).toBe(first);
	expect(readProfiledStreamEvents(file)).toBe(events);
	write("after!");
	expect(readRecords(run)[0]?.record.text).toBe("after!");
	expect(readProfiledStreamEvents(file)[0]?.text).toBe("after!");
});
