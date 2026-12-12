/** LRU with estimated retained-byte and entry limits. A large value is still
 * returned to its caller, but must not displace the entire warm cache. */
export class ByteBoundedCache<T> {
	private readonly entries = new Map<string, { value: T; bytes: number }>();
	private total = 0;
	constructor(readonly maxBytes: number, readonly maxEntries: number) {}
	get size(): number { return this.entries.size; }
	get estimatedBytes(): number { return this.total; }
	get(key: string): T | undefined {
		const entry = this.entries.get(key);
		if (!entry) return undefined;
		this.entries.delete(key);
		this.entries.set(key, entry);
		return entry.value;
	}
	delete(key: string): boolean {
		const entry = this.entries.get(key);
		if (!entry) return false;
		this.total -= entry.bytes;
		return this.entries.delete(key);
	}
	clear(): void {
		this.entries.clear();
		this.total = 0;
	}
	set(key: string, value: T, estimatedBytes: number): void {
		this.delete(key);
		const bytes = Math.ceil(estimatedBytes) + key.length * 2 + 96;
		if (!Number.isFinite(bytes) || bytes < 0 || bytes > this.maxBytes || this.maxEntries < 1)
			return;
		this.entries.set(key, { value, bytes });
		this.total += bytes;
		while (this.total > this.maxBytes || this.entries.size > this.maxEntries) {
			const oldest = this.entries.keys().next().value;
			if (oldest === undefined) break;
			this.delete(oldest);
		}
	}
}

/** Approximate payload plus container/string overhead without allocating a
 * second JSON representation. Charge UTF-16 strings conservatively. This
 * is a cache admission estimate, not a guarantee about allocator RSS.
 * Input consists of parsed, acyclic JSON and display-only event records. */
export function estimateParsedBytes(value: unknown, limit: number): number {
	const stack = [value];
	let bytes = 0;
	while (stack.length) {
		const next = stack.pop();
		if (typeof next === "string") bytes += 32 + 2 * next.length;
		else if (Array.isArray(next)) {
			bytes += 48 + next.length * 8;
			if (bytes > limit) return Infinity;
			for (const item of next) stack.push(item);
		} else if (next !== null && typeof next === "object") {
			bytes += 64;
			for (const key of Object.keys(next)) {
				bytes += 32 + 2 * key.length;
				if (bytes > limit) return Infinity;
				stack.push((next as Record<string, unknown>)[key]);
			}
		} else bytes += 8;
		if (bytes > limit) return Infinity;
	}
	return bytes;
}
