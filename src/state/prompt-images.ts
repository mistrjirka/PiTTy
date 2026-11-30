/** Session-process clipboard attachments. References survive draft switching,
 * prompt history and local queues without putting binary data in the editor. */
import { randomBytes } from "node:crypto";

export type PromptImage = { type: "image"; mimeType: string; data: string };

export const MAX_PROMPT_IMAGE_BYTES = 16 * 1024 * 1024;
const MAX_PROMPT_IMAGES_BYTES = 32 * 1024 * 1024;
const MAX_STORED_IMAGE_BYTES = 128 * 1024 * 1024;
const IMAGE_REFERENCE = /\[Image #([a-f0-9]{16})\]/g;
export const PROMPT_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

export function promptImageReferences(text: string): string[] {
	return Array.from(text.matchAll(IMAGE_REFERENCE), (match) => match[1]!);
}

export function promptImageDeletionRange(
	text: string,
	cursor: number,
	direction: "backward" | "forward",
	selection?: { start: number; end: number } | null,
): { start: number; end: number } | undefined {
	for (const match of text.matchAll(IMAGE_REFERENCE)) {
		const start = match.index!;
		const end = start + match[0].length;
		if (selection && selection.start < end && selection.end > start)
			return { start: Math.min(start, selection.start), end: Math.max(end, selection.end) };
		if (direction === "backward" ? cursor > start && cursor <= end : cursor >= start && cursor < end)
			return { start, end };
	}
	return undefined;
}

export class PromptImageStore {
	private readonly entries = new Map<string, { bytes: Buffer; mimeType: string }>();
	private storedBytes = 0;

	add(bytes: Uint8Array, mimeType: string): string {
		if (!(PROMPT_IMAGE_TYPES as readonly string[]).includes(mimeType))
			throw new Error("Unsupported clipboard image format.");
		if (!bytes.length || bytes.length > MAX_PROMPT_IMAGE_BYTES)
			throw new Error("Clipboard image is empty or exceeds 16 MiB.");
		if (this.storedBytes + bytes.length > MAX_STORED_IMAGE_BYTES)
			throw new Error("Clipboard image storage is full. Restart PiTTy to clear it.");
		const id = randomBytes(8).toString("hex");
		this.entries.set(id, { bytes: Buffer.from(bytes), mimeType });
		this.storedBytes += bytes.length;
		return `[Image #${id}]`;
	}

	resolve(text: string): PromptImage[] {
		let totalBytes = 0;
		return promptImageReferences(text).map((id) => {
			const image = this.entries.get(id);
			if (!image) throw new Error("A pasted image is no longer available. Remove its reference and paste it again.");
			totalBytes += image.bytes.length;
			if (totalBytes > MAX_PROMPT_IMAGES_BYTES)
				throw new Error("Message images exceed 32 MiB in total.");
			return { type: "image", mimeType: image.mimeType, data: image.bytes.toString("base64") };
		});
	}
}

export const promptImageStore = new PromptImageStore();
