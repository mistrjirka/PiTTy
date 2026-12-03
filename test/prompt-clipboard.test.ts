import { expect, test } from "bun:test";
import { readPromptClipboard } from "../src/tabs/prompt-clipboard.ts";

test("host clipboard preferences pass OpenTUI MIME validation", async () => {
	const sshConnection = process.env.SSH_CONNECTION;
	const sshTty = process.env.SSH_TTY;
	delete process.env.SSH_CONNECTION;
	delete process.env.SSH_TTY;
	try {
		// OpenTUI validates the preferences before cancellation. An aborted
		// signal exercises the real API without reading the user's clipboard.
		await expect(readPromptClipboard(AbortSignal.abort())).resolves.toEqual({ status: "cancelled" });
	} finally {
		if (sshConnection === undefined) delete process.env.SSH_CONNECTION;
		else process.env.SSH_CONNECTION = sshConnection;
		if (sshTty === undefined) delete process.env.SSH_TTY;
		else process.env.SSH_TTY = sshTty;
	}
});
