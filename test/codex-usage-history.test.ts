import { afterEach, describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
	computeUsageStats,
	formatRunoutIn,
	loadUsageHistory,
	recordUsageSample,
	saveUsageHistory,
	type UsageSample,
} from "../src/integrations/codex-usage-history.ts";
import type {
	CodexUsage,
	CodexUsageWindow,
} from "../src/integrations/codex-usage.ts";

const roots: string[] = [];
afterEach(() => {
	for (const root of roots.splice(0))
		fs.rmSync(root, { recursive: true, force: true });
});

function tempPath(): string {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "pitty-codex-history-"));
	roots.push(root);
	return path.join(root, "history.json");
}

function window(overrides: Partial<CodexUsageWindow> = {}): CodexUsageWindow {
	return {
		usedPercent: 50,
		windowSeconds: 18_000,
		resetAfterSeconds: 9_000,
		resetAt: 1_000,
		...overrides,
	};
}

describe("loadUsageHistory / saveUsageHistory", () => {
	test("returns an empty history when the file is missing", () => {
		expect(
			loadUsageHistory(path.join(os.tmpdir(), "does-not-exist.json")),
		).toEqual({});
	});

	test("round-trips a history written to disk", () => {
		const file = tempPath();
		const history = { 18000: [{ t: 1, usedPercent: 10, resetAt: 1 }] };
		saveUsageHistory(history, file);
		expect(loadUsageHistory(file)).toEqual(history);
	});

	test("ignores malformed entries", () => {
		const file = tempPath();
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(
			file,
			JSON.stringify({
				18000: [{ t: 1 }, "bad", { t: 2, usedPercent: 5, resetAt: 1 }],
			}),
		);
		expect(loadUsageHistory(file)).toEqual({
			18000: [{ t: 2, usedPercent: 5, resetAt: 1 }],
		});
	});
});

describe("recordUsageSample", () => {
	const usage: CodexUsage = { windows: [window()] };

	test("records a first sample immediately", () => {
		const history = recordUsageSample({}, usage, 1_000);
		expect(history[18_000]).toEqual([
			{ t: 1_000, usedPercent: 50, resetAt: 1_000 },
		]);
	});

	test("throttles samples that arrive within the minimum interval", () => {
		let history = recordUsageSample({}, usage, 1_000);
		history = recordUsageSample(history, usage, 1_000 + 60_000);
		expect(history[18_000]).toHaveLength(1);
	});

	test("throttles one-second drift but records resets independently per window", () => {
		const weekly = window({ windowSeconds: 604_800 });
		let history = recordUsageSample({}, { windows: [window(), weekly] }, 0);
		history = recordUsageSample(history, {
			windows: [window({ resetAt: 999 }), { ...weekly, resetAt: 2_000 }],
		}, 60_000);
		expect(history[18_000]).toHaveLength(1);
		expect(history[604_800]).toHaveLength(2);
		history = recordUsageSample(history, {
			windows: [window({ usedPercent: 2, resetAt: 1_001 })],
		}, 120_000);
		expect(history[18_000]?.at(-1)?.usedPercent).toBe(2);
	});

	test("always records a new sample immediately after a reset", () => {
		let history = recordUsageSample({}, usage, 1_000);
		const resetUsage: CodexUsage = {
			windows: [window({ usedPercent: 2, resetAt: 2_000 })],
		};
		history = recordUsageSample(history, resetUsage, 1_000 + 60_000);
		expect(history[18_000]).toHaveLength(2);
		expect(history[18_000]?.[1]).toEqual({
			t: 1_000 + 60_000,
			usedPercent: 2,
			resetAt: 2_000,
		});
	});

	test("prunes samples older than the 31-day retention window", () => {
		const now = 32 * 24 * 60 * 60 * 1000;
		const history = recordUsageSample(
			{ 18000: [{ t: 0, usedPercent: 1, resetAt: 1_000 }] },
			usage,
			now,
		);
		expect(history[18_000]).toEqual([
			{ t: now, usedPercent: 50, resetAt: 1_000 },
		]);
	});

	test("retains samples within the 31-day window", () => {
		const now = 20 * 24 * 60 * 60 * 1000;
		const history = recordUsageSample(
			{ 18000: [{ t: 0, usedPercent: 1, resetAt: 1_000 }] },
			usage,
			now,
		);
		// A 20-day-old sample survives, so the average spans roughly the last month.
		expect(history[18_000]).toHaveLength(2);
	});
});

describe("persistence safety", () => {
	const file = tempPath();
	const usageA: CodexUsage = {
		windows: [window({ usedPercent: 10, resetAt: 1 })],
	};
	const usageB: CodexUsage = {
		windows: [window({ usedPercent: 20, resetAt: 1 })],
	};

	test("saves atomically and round-trips without leaving temp files", () => {
		const history = { 18000: [{ t: 1, usedPercent: 10, resetAt: 1 }] };
		saveUsageHistory(history, file);
		expect(loadUsageHistory(file)).toEqual(history);
		const leftovers = fs
			.readdirSync(path.dirname(file))
			.filter(
				(name) => name.includes("codex-usage-history") && name.endsWith(".tmp"),
			);
		expect(leftovers).toEqual([]);
	});

	test("merges samples written by separate processes", () => {
		// Samples are throttled to one per 4min, so space the writes like two
		// instances polling every 5 minutes would.
		const A1 = 1_000;
		const B1 = A1 + 5 * 60_000;
		const A2 = B1 + 5 * 60_000;
		// Process A writes first.
		saveUsageHistory(recordUsageSample({}, usageA, A1), file);
		// Process B loads A's file, records its own sample, saves.
		saveUsageHistory(
			recordUsageSample(loadUsageHistory(file), usageB, B1),
			file,
		);
		// Process A (stale in-memory) reloads the merged file, records again, saves.
		saveUsageHistory(
			recordUsageSample(loadUsageHistory(file), usageA, A2),
			file,
		);
		const final = loadUsageHistory(file)[18_000];
		expect(final).toHaveLength(3);
		expect(final?.map((sample) => sample.t).sort((x, y) => x - y)).toEqual([
			A1, B1, A2,
		]);
	});
});

describe("computeUsageStats", () => {
	test("counts both increases across one-second reset drift", () => {
		const samples = [
			{ t: 0, usedPercent: 8, resetAt: 10_000 },
			{ t: 1_800_000, usedPercent: 9, resetAt: 10_001 },
		];
		const current = window({ usedPercent: 10, resetAt: 10_000 });
		const stats = computeUsageStats(samples, current, 3_600_000);
		expect(stats.ratePercentPerHour).toBe(2);
		expect(stats.lastHourDeltaPercent).toBe(2);
		expect(stats.predictedRunoutAt).toBe(46 * 3_600_000);
	});

	test("accepts an hour anchor offset by one second", () => {
		const samples = [{ t: 0, usedPercent: 8, resetAt: 10_001 }];
		const current = window({ usedPercent: 10, resetAt: 10_000 });
		expect(computeUsageStats(samples, current, 3_600_000).lastHourDeltaPercent).toBe(2);
	});

	test("never reaches back across a usage drop or a changed reset time", () => {
		const current = window({ usedPercent: 10, resetAt: 10_000 });
		const anchor = { t: 0, usedPercent: 8, resetAt: 10_000 };
		for (const { usedPercent, resetAt, expectedRate } of [
			{ usedPercent: 2, resetAt: 10_001, expectedRate: 8 },
			{ usedPercent: 9, resetAt: 20_000, expectedRate: 0 },
		]) {
			const boundary = { t: 1_800_000, usedPercent, resetAt };
			const stats = computeUsageStats([anchor, boundary], current, 3_600_000);
			expect(stats.lastHourDeltaPercent).toBeUndefined();
			expect(stats.ratePercentPerHour).toBe(expectedRate);
		}
	});

	test("reports remaining percent from the live window", () => {
		const stats = computeUsageStats([], window({ usedPercent: 30 }), 0);
		expect(stats.remainingPercent).toBe(70);
	});

	test("computes the last-hour delta within the same reset epoch", () => {
		const now = 2 * 60 * 60_000;
		const samples: UsageSample[] = [
			{ t: 0, usedPercent: 10, resetAt: 1 },
			{ t: 30 * 60_000, usedPercent: 15, resetAt: 1 },
			{ t: now - 60 * 60_000, usedPercent: 20, resetAt: 1 },
		];
		const stats = computeUsageStats(
			samples,
			window({ usedPercent: 30, resetAt: 1 }),
			now,
		);
		expect(stats.lastHourDeltaPercent).toBe(10);
	});

	test("does not treat a reset as negative consumption", () => {
		const now = 2 * 60 * 60_000;
		const samples: UsageSample[] = [
			{ t: 0, usedPercent: 95, resetAt: 1 },
			{ t: now - 30 * 60_000, usedPercent: 2, resetAt: 2 },
		];
		const stats = computeUsageStats(
			samples,
			window({ usedPercent: 5, resetAt: 2 }),
			now,
		);
		expect(stats.ratePercentPerHour).toBeDefined();
		// Total consumption (3 points, ignoring the reset gap) over the full 2h span.
		expect(stats.ratePercentPerHour).toBeCloseTo(1.5, 5);
	});

	test("predicts a runout timestamp from the wall-clock average rate", () => {
		const now = 2 * 60 * 60_000;
		const samples: UsageSample[] = [
			{ t: now - 60 * 60_000, usedPercent: 40, resetAt: 1 },
		];
		const stats = computeUsageStats(
			samples,
			window({ usedPercent: 50, resetAt: 1, resetAfterSeconds: 3_600 }),
			now,
		);
		expect(stats.lastHourDeltaPercent).toBe(10);
		expect(stats.ratePercentPerHour).toBeCloseTo(10, 5);
		expect(stats.predictedRunoutAt).toBeDefined();
		// Remaining 50% at 10%/h => 5h to exhaustion.
		expect(stats.predictedRunoutAt).toBeCloseTo(now + 5 * 3_600_000, -2);
	});

	test("ignores a last-hour burst when projecting runout (idle-inclusive week pace)", () => {
		const now = 10 * 60 * 60_000;
		const samples: UsageSample[] = [
			{ t: 0, usedPercent: 0, resetAt: 1 },
			// Slow burn for most of the span, then a busy final hour.
			{ t: now - 60 * 60_000, usedPercent: 5, resetAt: 1 },
		];
		const stats = computeUsageStats(
			samples,
			window({ usedPercent: 15, resetAt: 1 }),
			now,
		);
		expect(stats.lastHourDeltaPercent).toBe(10);
		// 15% consumed over 10h wall-clock (idle included) => 1.5%/h.
		expect(stats.ratePercentPerHour).toBeCloseTo(1.5, 5);
		// Remaining 85% at 1.5%/h => ~56.7h, not the burst's 8.5h.
		expect(stats.predictedRunoutAt).toBeCloseTo(
			now + (85 / 1.5) * 3_600_000,
			-2,
		);
	});

	test("flags when the projected runout lands before the window resets", () => {
		const now = 2 * 60 * 60_000;
		const resetAtSeconds = now / 1000 + 3_600; // resets in 1h
		const samples: UsageSample[] = [
			{ t: now - 60 * 60_000, usedPercent: 85, resetAt: resetAtSeconds },
		];
		const stats = computeUsageStats(
			samples,
			window({
				usedPercent: 95,
				resetAt: resetAtSeconds,
				resetAfterSeconds: 3_600,
			}),
			now,
		);
		expect(stats.runsOutBeforeReset).toBe(true);
	});

	test("does not project a runout without enough history", () => {
		const stats = computeUsageStats([], window({ usedPercent: 50 }), 0);
		expect(stats.predictedRunoutAt).toBeUndefined();
		expect(stats.ratePercentPerHour).toBeUndefined();
	});

	test("ignores a stale last-hour anchor left by a long gap (e.g. PiTTy closed)", () => {
		const now = 10 * 60 * 60_000;
		const samples: UsageSample[] = [
			// Only sample is from 6h ago, well outside the last-hour tolerance window -
			// using it as "an hour ago" would misreport a 6h delta as a 1h rate.
			{ t: now - 6 * 60 * 60_000, usedPercent: 10, resetAt: 1 },
		];
		const stats = computeUsageStats(
			samples,
			window({ usedPercent: 40, resetAt: 1 }),
			now,
		);
		expect(stats.lastHourDeltaPercent).toBeUndefined();
		// The blended rate still uses the real elapsed wall-clock span, gap included.
		expect(stats.ratePercentPerHour).toBeCloseTo(5, 5);
	});
});

describe("formatRunoutIn", () => {
	test("reports steady when there is no projection", () => {
		expect(formatRunoutIn(undefined)).toBe("steady");
	});

	test("formats a multi-hour projection", () => {
		expect(formatRunoutIn(5 * 3_600_000, 0)).toBe("5h 0m");
	});

	test("treats a past projection as now", () => {
		expect(formatRunoutIn(0, 1_000)).toBe("now");
	});
});
