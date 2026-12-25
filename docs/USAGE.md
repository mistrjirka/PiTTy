# Using PiTTy

[← Back to README](../README.md) · [Documentation index](README.md)

PiTTy starts the normal Pi chat immediately. A new empty session shows the logo, common commands, and recent sessions without taking focus away from the prompt.

## Launching PiTTy

```bash
pitty                              # current directory
pitty -C /path/to/project          # another project directory
pitty -c                           # continue the newest session
pitty --session /path/to/file.jsonl
pitty-resume -C /path/to/project   # open the session picker immediately
```

### Command-line options

| Option | Purpose |
| --- | --- |
| `-C, --cwd <dir>` | Set the working directory |
| `-c, --continue` | Continue the newest Pi session |
| `--session <path>` | Open a specific session file |
| `-m, --model <id>` | Select a model |
| `--provider <id>` | Select a provider |
| `--thinking <level>` | Set the initial thinking level |
| `--pi <path>` | Use a non-default Pi executable |
| `--no-sidebar` | Start with the sidebar hidden |
| `--session-picker` | Open the session picker at startup |
| `--log-dir <dir>` | Override the diagnostics directory |
| `--no-logs` | Disable file diagnostics |
| `--verbose-rpc-logs` | Include RPC contents; may expose prompts or source |

Run `pitty --help` for the launcher-supported list in the installed version.

## Commands inside PiTTy

Type `/` to open command suggestions. PiTTy merges its local commands with extension commands, prompt templates, and skills reported by Pi.

| Command | Purpose |
| --- | --- |
| `/help` | Show PiTTy commands and controls |
| `/commands` | List Pi extension, template, and skill commands |
| `/sessions` | Browse and resume current-project sessions |
| `/resume` | Alias for `/sessions` |
| `/model` | Show or change the active model |
| `/models` | List available models |
| `/thinking` | Show or change reasoning effort |
| `/thoughts` | Expand or collapse thinking blocks |
| `/prompts` or `/map` | Open the request map |
| `/memory` | Browse, search, and remove persistent memory (requires `pi-hermes-memory`) |
| `/compact` | Compact conversation context |
| `/new` | Start a new Pi session |
| `/name` | Set the session name |
| `/tools` | Expand or collapse tool output |
| `/sidebar` | Enable or disable the sidebar |
| `/settings` or `/status` | Show current UI and Pi settings |

Open `/login` for provider connections. For OpenAI Codex choose **Sign in** then **Browser login**. PiTTy opens the default browser. Use **F2** to retry or **F3** to copy the full link. For API keys use `/login` in Pi directly.

## Keyboard and mouse controls

| Input | Action |
| --- | --- |
| `Enter` | Insert the highlighted slash suggestion first; otherwise submit or queue steering |
| `Shift+Enter` | Insert a newline |
| `Alt+Up` | Edit the last pending message |
| `Up` / `Down` on an empty single-line prompt | Browse session-local prompt history |
| `Ctrl+V` | Paste a screenshot/image or text from the local clipboard |
| `Ctrl+C` with a nonempty draft | Clear the draft and save it to prompt history |
| Mouse wheel / `PgUp` / `PgDn` | Scroll the active transcript |
| `Ctrl+Home` / `Ctrl+End` | Jump to the beginning or latest message |
| `Ctrl+P` | Open the searchable model selector |
| `Ctrl+X` | Open Settings |
| `Ctrl+T` / `Shift+Tab` | Cycle thinking effort |
| Click a Thinking heading | Toggle one thinking block |
| `Ctrl+R` | Open the request map |
| `Ctrl+M` | Browse, search, and remove persistent memory (requires `pi-hermes-memory`; on terminals that can't report it distinctly from Enter, use Settings > Memory or `/memory` instead) |
| `Ctrl+S` | Toggle the sidebar |
| `Ctrl+O` | Expand or collapse tool and thinking details globally |
| `Ctrl+I` / click a subagent | Open or close the subagent inspector |
| `F6` / `Shift+F6` | Select the next or previous subagent |
| `Ctrl+A` | Pause a selected running legacy `pi-subagents` child |
| Click `▶ Resume` | Resume a selected paused legacy `pi-subagents` child |
| `Ctrl+Shift+A` | Stop the selected active controllable subagent (both supported runtimes) |
| `Ctrl+Shift+L` | Create a diagnostics bundle |
| `Esc` | Cancel a pending-message edit, close the active dialog/inspector, or abort the current Pi turn |
| `Ctrl+C` twice from an empty draft | Exit PiTTy |

## Mathematical equations

PiTTy renders inline LaTeX delimited by `$...$` or `\(...\)`, and display equations delimited by `$$...$$`, `\[...\]` or a fenced `math` block.

Inline math uses Unicode symbols and scripts, with explicit parentheses for complex expressions. Display math uses aligned terminal cells for stacked fractions, limits, roots, matrices and other supported notation. Click **LaTeX equation · show source** to view the original formula. Wide equations scroll horizontally.

Math is typeset locally after an assistant message finishes, using KaTeX to parse the source. It does not need a browser, graphics protocol or external TeX installation. Terminal font coverage affects the glyphs. This is terminal typography, not pixel-perfect TeX: unsupported or oversized expressions fall back to their source. Code spans and non-math code blocks remain unchanged. The saved conversation is never rewritten.

## Reading conversation history

Scroll upward with the mouse wheel, `PgUp`, or the scrollbar to load older messages automatically. PiTTy adds history in batches and preserves the message you are reading. Returning to the latest messages restores the bounded live transcript window.

After a successful final answer or the next user message, completed tool runs collapse into expandable Tool trace headings. Assistant progress text, your messages and the final answer stay visible in their original order. Reopened conversations use the same folding, including tool runs between user messages with no final answer. Click a Tool trace heading to show its calls. Running tools and interrupted assistant messages remain visible.

## Sessions

Use `/sessions` or `/resume` to search sessions associated with the current project. Each row shows the last assistant model, title, local activity time, short session ID and a recent user prompt or assistant excerpt when available. A model chosen after the last turn appears separately as **Selected**. Search by model, provider, ID or text. Combine terms such as `astra paper`. Matches on the model or ID come before mentions in messages. In large histories the picker reads the beginning and end only, so it can miss a rename in the middle or a turn behind a huge attachment. It omits counts for sampled histories. `pitty -c` still opens the most recently modified session in the project.

Managed Pi stores byte offsets for large saved tool states under `cache/pitty-session-v1` in the agent directory. Opening a large history for the first time can still take time. Later opens can skip saved state until a tool needs it. File changes outside Pi, missing indexes or invalid offsets fall back to normal loading. The original conversation remains in its JSONL file.

Selecting a session reloads its conversation inside the same PiTTy process. If Pi is currently streaming, PiTTy asks before switching.

The `pitty-resume` launcher is useful when choosing an existing session is the primary task:

```bash
pitty-resume -C /path/to/project
```

## Settings

`Ctrl+X` opens Settings. Model and Thinking effort control the active Pi session. **Compaction** selects the method and the action before cache expiry. Cache-aware compaction is the default. Choose **Two-model extension** to use `pi-one-round-compaction` when that extension is loaded. Installing the extension does not select it. The selected method applies to manual, automatic, and cache-expiry compaction. Cache-aware is a global preference: on a provider without a safe isolated request, manual and required automatic compaction use a clearly labelled standalone summary. JSON-defined providers using only the standard OpenAI-compatible chat-completions API can replay the captured request prefix without a native continuation; cache hits depend on the server and are not guaranteed. Cache expiry maintenance requires a known cache lifetime, and native extensions or provider wire transforms that cannot be replayed safely remain excluded.

**Before cache expiry** defaults to **Compact before expiry**. **Keep cache warm** refreshes a supported cache without compacting. **Off** disables expiry maintenance. Existing explicit cache-warming preferences are preserved. `/autocompact off` also pauses expiry compaction. Pi waits for a safe boundary and defers maintenance while you type. An unsupported method shows its reason.

**Claude account** saves the profile used by the next tab or fork and switches the active tab without a restart. The switch needs pi-doppelclaude 0.14.27 or later and runs between turns. Other open tabs keep their account. The first turn after a switch has no prompt cache. The footer reads usage from the active tab's provider query, with a profile-bound fallback for older runtimes. It labels both the 5-hour and weekly windows. `?` means unknown, and failed reads keep the last measurement marked stale with its age. Selecting another account does not relabel the active tab's numbers.

**Subagent models** lists every `@mistrjirka/pi-subagent` profile. Opening a profile shows its Model and Thinking level. In the Two-model extension mode, Compaction also exposes that extension's Model and Thinking settings. Changes apply to the next compaction or spawned child without a restart. **The Compaction > Summary model is independent of the active chat model**: switching chat models does not change it. Select a replacement there if the configured model is retired; no silent automatic provider or paid-model switch is made by PiTTy.

Compaction thinking is written to the top-level setting and to both the `audit` and `execution` lanes. This matters because the extension pins the audit lane to its own `medium` default, so a top-level-only change never reached it. The row shows the effective value for each lane when they differ.

The extension model and thinking controls edit the extension's own configuration — `one-round-compaction.json` in the Pi agent directory and `subagentProfiles` in `settings.json` — and preserve every other key, including per-lane compaction model overrides. Each row names the effective value and its source (`profile` means the agent's own `.md` frontmatter pins the value, so changing shared defaults alone will not move it — set the value on that agent instead). When a project-level `.pi/` configuration already overrides a value, PiTTy updates that file; otherwise it updates the global configuration. Thinking pickers list only the levels the selected model accepts, plus `off`.

## Models and thinking effort

`Ctrl+P` opens a searchable model selector. Search matches provider, model identifier, and display name. The list opens immediately and then syncs with Pi: a `syncing with Pi…` line shows while it refreshes, and a `sync failed — showing cached list` line when Pi cannot be reached. Closing or selecting a model returns focus to the unchanged chat draft.

Context windows are Pi's per-provider numbers (`openai/gpt-6.1-sol` reports 272k while the Codex entry reports 500k). PiTTy shows them as reported; pick the provider entry with the window you need.

Use `Ctrl+T`, `Shift+Tab`, or `/thinking` to change Pi's reasoning effort. Available levels depend on the selected provider and model.

## Follow-ups and steering

On PiTTy's managed runtime, `Enter` queues a correction without interrupting the model request or tool execution. Pi waits for the current tool batch, then includes every queued correction in order in the final tool result sent to the model. If the response contains no tool call, Pi delivers the corrections as ordinary user messages. The saved conversation still shows each user message separately. Running Python scripts finish normally. Use explicit cancellation to stop work.

Follow-up messages keep their queue behavior. During compaction, new messages wait until the saved context is ready. If a slash suggestion is visible, `Enter` accepts that suggestion first. `Alt+Enter` has no action in the main editor and leaves the draft unchanged.

The **Pending input** panel above the editor shows messages that Pi has not started processing:

| Action | Result |
| --- | --- |
| Click **Edit**, click the message text, or press `Alt+Up` | Open a pending message in the editor |
| Press `Enter` while editing | Save the changed message in its queue position |
| Click **Cancel edit** or press `Esc` while editing | Discard the edit and restore your previous draft |
| Click **Cancel** beside a pending message | Remove that message without stopping the current turn |
| Click **Combine next** | Join that message and its next neighbor with a blank line |

Combine is available only for consecutive messages with the same delivery mode. Messages stay separate unless you choose Combine.

The original message remains queued while you edit. If Pi starts processing it before you save or cancel the message, the action reports that it is no longer queued. An unsuccessful save keeps your edited text in the editor. It does not rewrite conversation history or resend the text automatically.

You can send more messages during manual or automatic compaction. Pi acknowledges and displays them in the queue, then processes them after compaction. The editor clears after queue acceptance, so another Enter does not duplicate the same draft.

With `pi-bg-bash` installed and PiTTy's managed runtime, accepted new input moves running foreground commands to the background. The same process keeps running, and its output remains available. Any explicit command timeout keeps its original deadline.

These RPC queue controls require PiTTy's managed Pi runtime. When you explicitly select an older Pi executable, local follow-ups remain editable and messages sent during compaction wait locally. Messages already queued inside that older runtime remain read-only.

## Tool timing

Tool rows show elapsed time and any declared command timeout. Bash timeouts use seconds, so a `7200`-second limit appears as `2h 0m`. A **wait up to** value limits a polling call, not the running task.

## Optional integration views

PiTTy remains fully usable without these packages:

```bash
pi install git:github.com/mistrjirka/pi-subagent
# Legacy runtime also supported: pi install npm:pi-subagents
pi install git:github.com/mistrjirka/pi-one-round-compaction
# Alternative compaction engine: pi install npm:pi-smart-compact
pi install npm:pi-web-access
pi install npm:pi-diet-semble
pi install npm:pi-hermes-memory
# MCP configuration from Settings: pi install npm:pi-mcp-adapter
```

`@mistrjirka/pi-subagent` adds profile-driven child-agent and nested-tree inspection, waiting-state visibility, steering, and stop controls. Legacy `pi-subagents` remains supported and additionally exposes its pause/resume controls. `pi-hermes-memory` backs the Memory browser with persistent global and project memory. `pi-web-access` adds web search and page-fetch tools, `pi-diet-semble` adds semantic code search, and `pi-one-round-compaction` adds one-round parallel compaction with streamed lane progress. `pi-smart-compact` remains supported as an alternative compaction engine and reports coarse compaction progress in PiTTy's existing surface.

### MCP servers

MCP works with Pi's built-in support (Pi 0.99 or newer) and with `pi-mcp-adapter`; the adapter is only needed on older Pi versions. Settings > MCP servers edits the active backend's own files:

- **Built-in MCP**: `~/.pi/agent/mcp.json` for every project and `.pi/mcp.json` for one project. Pi connects enabled servers at session start, so saved changes apply after PiTTy restarts the Pi session.
- **Adapter**: `~/.config/mcp/mcp.json` and `.mcp.json`.

If `-builtin:mcp` is still in `settings.json` (left behind by the adapter), Settings shows **Enable built-in MCP**; it removes that entry from the global and project settings and restarts the session. OAuth sign-in for HTTP servers is handled by Pi itself (`/mcp` in the Pi TUI, or `pi mcp login <server>`).

With the adapter, the sidebar shows `MCP <connected>/<enabled> connected` and hovering the row floats a tooltip-style card with the connected server names to its left; nothing below moves. Servers the adapter has cached but not connected — its deferred startup path — count as enabled but not connected until something uses them; the row falls back to the adapter's footer counts in that state. With built-in MCP, Pi does not expose live connection state to the host, so the sidebar shows `MCP <enabled> servers` and hovering floats the same kind of card with the enabled names, noting that Pi manages connections.

## Updates and upgrades

PiTTy checks GitHub Releases asynchronously at startup; set `PITTY_NO_UPDATE_CHECK=1` to disable it. Use `pitty upgrade --check` to inspect the available version, or `pitty upgrade --version <version>` for an explicit target. Upgrades require the selected archive's SHA-256 entry in `SHA256SUMS`, stage replacement in a sibling `.pending` directory, activate on the next normal start, and roll back if activation validation fails.

## OpenCode Go five-hour quota

Warnings and automatic recovery are **off by default**. Use `/go-resume on` to opt in for the current tab. To enable them in new tabs, save `{"enabled":true}` in `go-resume.json` next to PiTTy's theme settings. On Linux the default path is `~/.config/pitty/go-resume.json`. Remove the file or set `enabled` to `false` to restore the default.

When an `opencode-go` model has 10% or less left, PiTTy advises it once per window to checkpoint, record live jobs and tell collaborators when it expects to return. The warning includes the local reset time. The agent can keep working. PiTTy never posts on its behalf.

PiTTy checks Go usage on active requests at most once per minute, so a large request can exhaust the allowance before a warning. After a quota error and Pi's own retries, PiTTy checks the Go usage endpoint again. Only a confirmed five-hour block schedules a wake. It checks again five seconds after reset and retries up to three times at 30-second intervals if the reading is unavailable, the quota remains blocked or the agent is busy.

Keep the tab open with the same Go model. New work, model changes, session changes or cancellation clear the wake. A weekly or monthly block prevents it. The continuation asks the agent to check deadlines, handoffs and live jobs before resuming. PiTTy does not replay commands or extend deadlines.

Use `/go-resume status` to check the timer. `/go-resume off` cancels it and disables warnings and recovery for the tab. `/go-resume on` enables them for future requests. This requires the managed Pi runtime and a stored OpenCode Go key in the Pi agent directory.

## Subagent ordering

Active and queued subagents are grouped first. Within each group, launch/index order remains stable; activity updates do not reorder peers.

## Diagnostics

Normal logs are written under `~/.local/state/pitty/`. Create a shareable archive with:

```bash
npm run diagnostics
```

Review the archive before sharing it. Normal RPC logs omit full prompt, source, and tool-output contents, but paths and error snippets may remain. `--verbose-rpc-logs` can contain sensitive material.

## Common troubleshooting

### PiTTy cannot find Pi

Confirm that the Pi executable is available:

```bash
pi --version
```

Use `pitty --pi /path/to/pi` when Pi is installed outside `PATH`.

### Optional panels are missing

Run the corresponding `pi install` command above, then restart PiTTy. Missing optional integrations are intentionally nonfatal.

### The status bar lost a usage tracker

The footer shows Claude, Codex, and OpenCode usage only while everything fits in one row. When space runs out, the key hints step down first (`ctrl+o details` disappears) and only then do usage summaries shrink. A missing Codex segment with no `sync failed` notice and no fetch failure in the diagnostics log usually means the row was full; widen the terminal. If `~/.pi/agent/auth.json` has no `openai-codex` OAuth entry, the Codex segment is hidden until the next `/login`.

A `·stale 3h32m` marker on the Claude segment means cswap's live usage needs a relogin, so PiTTy shows the last fetched usage and its age instead of claiming the login expired. The model itself keeps working through Pi's own credentials.

### Terminal rendering looks wrong

Use a modern monospace terminal font with box-drawing support. Very small terminals fall back to the plain `PiTTy` wordmark to avoid clipping.

Image attachments in tool results appear as bounded inline previews, not Base64 text. PiTTy asks OpenTUI to choose Kitty graphics, Sixel, or Unicode blocks according to detected terminal capabilities. The `details` control enlarges the preview and shows any additional images. tmux can hide graphics capabilities: when passthrough is disabled or the outer terminal lacks a supported image protocol, the Unicode-block fallback is expected. PiTTy does not change tmux settings.

### Login is unavailable

In Herdr the browser and desktop clipboard are on the machine running PiTTy. If the browser is on a different machine, choose **Device code login** when available. Use **Show link** only on a private screen. If a provider is unavailable, complete `/login` in Pi and restart the PiTTy tab.

### Background jobs

Install `pi install npm:pi-bg-bash` to enable the optional background shell tools. While a Pi session is active, the right sidebar shows up to 100 current or recent jobs. Select a job to inspect its original command, current status, and scrollable output. **Older**, **Newer**, and **Latest** navigate 64-KiB output pages. **Analyze with Pi** is opt-in and sends the selected page to Pi. The viewer is read-only and does not consume the `bash_output` cursor.

### Pasting images

With the main prompt focused, copy an image or screenshot and press `Ctrl+V`. PiTTy inserts an image reference; Enter submits the original image as a native Pi attachment. Delete the reference to remove it. Attachments are held in memory for the current PiTTy process and follow the draft or queued message. Use an image-capable model. Clipboard images are limited to 16 MiB each and 32 MiB per message. Ordinary terminal text paste continues to work; standard SSH sessions do not expose the client image clipboard to the remote PiTTy process.

### Inspecting or retiring old Python checkpoints (offline)

Code-tool checkpoints contain the full interpreter heap. They are separate from
the text of the conversation, but older logs store them inline. If a session is
large, the managed byte-range index identifies its large checkpoint fields without
loading their contents. From the repository:

```sh
node scripts/prune-code-checkpoints.mjs /path/to/session.jsonl
```

This is a dry run. The planner respects the last successful compaction on **each**
leaf branch, retains every checkpoint within its retained suffix and the one
immediately before it, and conservatively preserves paused/running/unknown
checkpoints. An uncompacted branch retains all its checkpoints. Missing or
inconsistent index/graph information is not a reason to delete anything.

To validate a separate compacted copy, optionally pass
`--output /path/to/new-session.jsonl`. The output must not exist; the tool checks
the source file generation, copies all non-retired bytes, and never modifies or
replaces the input. Stop the session before choosing to use a pruned copy.
The old history remains readable, but the retired Python restore points are
intentionally unavailable. Returning to one of them will explicitly require a
Python reset, rather than silently using an incorrect checkpoint.

This utility is for older inline sessions only. Current checkpoint storage
uses separate immutable files, retired after successful durable compaction.
Don't rewrite an open multi-gigabyte JSONL file or remove snapshots before a
new checkpoint is durable.

### Compactable Python checkpoints for new sessions (Linux)

No setup is needed. New persisted conversations on supported local Linux
filesystems with util-linux `flock` available automatically use this storage.
Existing session files are never migrated automatically. Large (`>=16 KiB`) encoded
Python states now live in `SESSION.jsonl.code-state/` as immutable hashed files,
while the JSONL retains small content references and all transcript entries.
Native Pi forks copy or hard-link referenced files into their own directory;
moving or backing up a raw JSONL manually requires copying this directory too.
Missing, corrupt or retired restore points fail explicitly, without replay or
falling back to a different checkpoint. Use reset=true only deliberately.

After appending and syncing a successful compaction, the managed runtime
retires eligible old state files but preserves every existing branch leaf's
retained suffix and preceding restore point, labeled prefixes, and suspended,
running or unknown cells. It does not collect unrelated or unreferenced
sidecar files, remove inline states, rewrite the live JSONL, or change the
checkpoint codec. Compacted historical messages stay browsable, but their old
Python restore points may no longer be recoverable.

Deletion requires a supported local Linux filesystem and a per-session
exclusive util-linux `flock` lease. Opening the same sidecar session in another
managed process is refused; **different sessions in one project are independent**.
Do not open a sidecar-backed session in an older/unmanaged writer that does not
respect its lease. Unknown filesystem or failed proof of ownership prevents
automatic retirement; the log is revalidated and synced before every prune.
If the persisted log is larger than 128 MiB, malformed, or differs from the
in-memory tree, the automatic prune is skipped. On unsupported platforms
or when util-linux flock is unavailable, new conversations automatically use inline checkpoints.
