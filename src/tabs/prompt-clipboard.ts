/** Read the host clipboard only in response to an explicit paste shortcut. */
import { createHostClipboard, type ClipboardReadResult } from "@opentui/core";
import { MAX_PROMPT_IMAGE_BYTES, PROMPT_IMAGE_TYPES } from "../state/prompt-images.ts";

export async function readPromptClipboard(): Promise<ClipboardReadResult> {
	// A terminal connection does not transfer the client's binary clipboard.
	// Do not accidentally read the remote machine's unrelated clipboard.
	if (process.env.SSH_CONNECTION || process.env.SSH_TTY)
		return { status: "unsupported" };
	const clipboard = createHostClipboard({ maxReadBytes: MAX_PROMPT_IMAGE_BYTES, timeoutMs: 3000 });
	try {
		return await clipboard.read({
			preferredTypes: [...PROMPT_IMAGE_TYPES, "text/plain;charset=utf-8", "text/plain"],
		});
	} finally {
		await clipboard.dispose();
	}
}
