# Changelog

## 1.3.15

- Keep the maintained pi-bg-bash package at 0.8.0 while the private Pi runtime remains at 1.10.0. Upgrades migrate only the former unversioned package source after validating the installed pin, preserving resource filters and unrelated settings. Custom pins are not replaced.

## 1.3.14

- Fix the cache-aware compaction selector for custom local providers. Standard JSON-configured OpenAI chat-completions endpoints can replay the captured conversation prefix in an isolated summary request. Cache hits depend on the endpoint retaining that prefix; the UI does not promise cache savings or a cache-expiry timer when the provider cannot report a lifetime.
- Cache-aware remains selectable as a global preference even when the current model uses a standalone summary instead. Native live-context providers, mixed/unknown APIs and non-replayable request transforms are not treated as isolated compaction. The settings panel shows the fallback and reports failed or unchanged policy saves instead of silently ignoring input.

## 1.3.13

- Codex browser login now opens the default browser automatically. Use F2 to retry and F3 to copy the complete sign-in link. Login controls stay visible on small terminals. Linux Herdr sessions can recover missing desktop settings.

## 1.3.12

- OpenCode Go and OpenCode model selectors now use the latest validated remote catalog to determine which built-in chat models are selectable. Retired aliases no longer reappear from bundled model metadata after refresh. Offline fallback and explicit historical model lookup remain available; no model is silently substituted.

## 1.3.11

- New persisted conversations on supported Linux filesystems automatically use separate Python checkpoints and retire obsolete ones after durable compaction. No environment variable or setup is needed. Old inline sessions remain unchanged; unsupported filesystems or missing util-linux flock fall back to inline storage.

## 1.3.10

- Session selection shows the last model, selected model after a switch, recent activity and short session ID without reading entire multi-gigabyte transcripts. The managed loader reuses checked byte-range indexes for large inline checkpoints.
- Compaction shows its independently configured summary models and preserves provider failures in the originating tab instead of hiding them behind a generic cancellation.
- On Linux, opt in with `PITTY_CODE_CHECKPOINT_SIDECARS=1` before starting a new session to store large Python checkpoints beside the session and retire obsolete blobs only after durable compaction. Retained branches, labeled history, and pending or paused cells are protected. Existing inline sessions are not migrated automatically.
- A copy-only offline tool can identify and retire obsolete inline checkpoints from older indexed sessions; transcript text remains unchanged.

## 1.3.9

- OpenCode Go can warn the active model at 10% remaining and resume interrupted work after the five-hour quota resets. The warning includes the local reset time and recommends a checkpoint and a handoff to teammates.
- Both features are off by default. Use `/go-resume on` for the current tab, `/go-resume status` to check the timer and `/go-resume off` to cancel. To opt in for new tabs, save `{"enabled":true}` in `go-resume.json` beside PiTTy's theme settings.
- Keep the tab open with the same model selected. A new task or a model switch cancels the wake. Weekly and monthly blocks prevent automatic recovery.

## 1.3.8

- Use `agent_send` from the root to reopen a completed child with its saved context. `agent_list` shows saved children after a restart. Explicitly stopped agents stay stopped.
- Maintained installations now require pi-subagent 0.6.9.

## 1.3.7

- Shorten Python helper documentation, skill paths and subagent guidance. Keep tool signatures and permissions unchanged.
- For two-model compaction in long chats, reserve up to 12,000 tokens for recent dialogue even when tools exhaust the soft target. Safe cut points can retain less.
- Show up to 20 compacted user messages with shorter references. Preserve closing corrections and the last visible reply in split turns when available. Resolve older messages across forks.
- Maintained installations now require pi-one-round-compaction 0.4.10 and pi-subagent 0.6.8.

## 1.3.6

- Subagents now use the provider and model selected in Settings. If the selection is unavailable, PiTTy reports it instead of silently choosing a similar ID such as Muse Ember Free. This release requires pi-subagent 0.6.7.
- Switching sessions no longer makes the background task display read the previous session's expired context. Commands stay with their owning session.

## 1.3.5

- Fix usage-rate and runout estimates when the provider’s reset timestamp shifts by one second without an actual reset.

## 1.3.4

- Highlight fenced JSON, Python, shell, C/C++, CUDA (C++ grammar), Rust, Go, YAML, TOML, HTML/CSS, Java and Lua using local Tree-sitter grammars. Correct TSX highlighting and add Zig support. Colors follow the active theme, and unknown languages remain plain text.

## 1.3.3

- Load background-command input promotion in managed RPC subagents, so parent messages can release foreground shell calls without stopping or restarting the process.
- Keep successful subagents alive until their background work has completed and the child can process the result. New parent input remains responsive.
- Prefer background execution for long child commands, preserve execution deadlines, and require pi-subagent 0.6.6 to retain `bash_wait` in restricted profiles.

## 1.3.2

- Require Eigen Memory 0.13.0 and one-round compaction 0.4.9 for maintained installations so upgrades include the recall and decision-state fixes.
- Wait for a restarted Pi process to answer before reporting success. Report delayed startup failures and keep explicit recovery available.
- Reconcile old questions with later user answers in native and cache-aware compaction. Preserve each current decision, its scope and available source reference, and defer questions outside current work.
- Update split-turn checkpoints as one current state so an answered question is not kept beside a newer answer. Keep existing session records and compaction settings compatible.

## 1.3.1

- Render inline and display LaTeX in Markdown, including fractions, roots, scripts, sums, integrals and matrices, using selectable terminal text.
- Keep original formulas available, preserve code spans and fenced source code, and fall back to source for unsupported expressions.
- Load the parser only when math is present and bound the rendered-equation cache.

## 1.3.0

- Keep assistant progress messages visible in their original order when completed tool runs collapse. Each tool-only run remains expandable.
- Collapse completed tool runs when the next user message arrives, including restored history with no final answer between user messages.
- Load older messages automatically when scrolling upward. Preserve the visible message through layout updates, guard against duplicate loads, and retain the bounded live transcript window.

## 1.2.54

- Remove the automatically generated duplicate tool directory from the managed Pi prompt. Preserve native tool declarations, routing guidance, explicit custom tool sections and codemode discovery.
- Require Eigen Memory 0.12.1, which supplies shared memory-write instructions once while preserving each tool's schema and action-specific description.
- Verify packaged tool dispatch and prompt behavior with an offline provider, including default, custom and forced memory prompts.

## 1.2.53

- Support pi-bg-bash 0.8.0's per-session registry without breaking 0.7.1. Preserve immediate input handoff, foreground abort behavior, and background task status.

## 1.2.52

- Add a separate configurable soft total-context target for cache-aware compaction (default 40,000 tokens), including system instructions, tool declarations and summary. Reserve summary space before selecting the raw history suffix.
- Preserve the exact cached prefix, unseen tool results and new input. Show the fixed context size, actual checkpoint estimate and cache reuse, and report when the target is exceeded.
- Keep two-model compaction settings independent.

## 1.2.51

- Automatically fold completed tool traces before successful final answers in the main transcript. Keep the current trace open, preserve user messages and final answers, and expose intermediate work through a clickable summary.
- Dispose folded message cards instead of just hiding their native UI objects. Preserve active tools, notices and interrupted responses, and retain explicit expansion choices while continuing the session.

## 1.2.50

- Defer persisted Python snapshots from 16 KiB instead of 256 KiB. Preserve exact state recovery, including session migration.
- Bound parsed subagent transcript caches by estimated bytes and entry count, with LRU eviction and inexpensive cache-hit checks. Release unusually large closed inspector projections.
- Refresh stale remote references before rejecting an otherwise clean published plugin checkout. Keep genuine local edits and unpublished commits protected.

## 1.2.49

- Enforce the live 180-item transcript window on every active-runtime update, including managed queue and autonomous tool turns. Preserve explicitly loaded history until returning to the live tail.
- Index mounted message rows once per update and keep unchanged roster/queue projections stable. Avoid filesystem discovery on unrelated tool updates.
- Remove redundant Combine next controls from pending input; keep individual editing and cancellation and the managed queue batching behavior.

## 1.2.48

- Require one-round compaction 0.4.7. Budget the complete post-compaction context, including preserved system instructions, tool declarations and a conservative observed provider residual.
- Reserve space for both parallel summaries and select a smaller safe recent suffix. Preserve complete tool-call/result pairs and intact summaries.
- Display fixed context cost and explicitly report when the requested target is infeasible. Accept the older installed v6 telemetry and roster fields.

## 1.2.47

- Allow `/btw` with declared request observers and hooks scoped to other providers. Preserve main-request observers, separate cancellation, and rejection of applicable request transformations.
- Include the extension loader in the managed runtime so provider-hook declarations survive installed RPC loading.
- Add bundled-runtime coverage for side questions before the first main request and during active work with provider hooks enabled.

## 1.2.46

- Update managed Pi to upstream stable 1.10.0, retaining PiTTy fork patches and the exact verified Code Tool runtime.
- Include upstream GPT-6.3 Astra support, Anthropic tool naming controls and thinking-toggle fixes.

## 1.2.45

- Add GPT-6.3 Astra to the managed Pi model catalogs for Codex, OpenAI and Azure. Backport upstream commit `03808d77c` without changing the Pi 1.9.1 base or existing fork patches.

## 1.2.44

- Require pi-subagent 0.6.5. Implementers remain resident by default, and agent_send explicitly assigns new tasks or resumes work with the same context.

## 1.2.43

- Require pi-subagent 0.6.4, which prefers reusing implementers with relevant context for new related assignments.

## 1.2.42

- Require pi-subagent 0.6.3 and PiTTy-Skills 0.2.6 so the main agent explicitly owns the user-facing result, including delegated implementation.

## 1.2.41

- Require pi-subagent 0.6.2, which recovers child telemetry after temporary storage quota exhaustion and cleans failed status writes.
- Test real managed-child live and restored transcripts and running/completed inspector states.

## 1.2.40

- Update managed Pi to upstream 1.9.1, preserving all managed steering, session, usage, Python cancellation and side-question patches.
- Include upstream fixes for MCP subprocess shutdown, authentication refresh and streaming Markdown.

## 1.2.39

- Switch the active tab's Claude account from settings without restarting Pi. PiTTy runs pi-doppelclaude's `/claude-account` command (0.14.27 or later) and keeps the new account if the tab's Pi process restarts. New tabs use the selected account as before.

## 1.2.38

- Update the managed private Pi runtime to upstream Pi 1.9.0 while retaining PiTTy steering, session history, Python cancellation and side-question patches.
- Include upstream Google AI Ultra sign-in, improved codemode/MCP tool discovery and ranked llama.cpp model selection.

## 1.2.37

- Make Markdown file and folder links actionable: resolve paths relative to the project, open local folders or reveal files, and copy paths over SSH or in headless terminals.
- Ctrl-click copies web or file destinations. Failed opens show the full destination instead of silently doing nothing.

## 1.2.36

- Fix explicit cancellation of a foreground Python cell: let the cancelled nested tool finish cleanup and return its actual error instead of prematurely reporting a running cell.
- Preserve normal non-interrupting steering and bounded cancellation of unresponsive host calls.

## 1.2.35

- Update the managed Pi base to upstream 1.8.0. Preserve non-interrupting tool-result steering, editable pending inputs, session recovery, cache controls and Python checkpoints.

## 1.2.34

- Deliver all steering corrections in the last completed tool result at the next request boundary, preserving the original session transcript.
- Remove automatic steering cancellation, skipped-tool errors and automatic Python suspension. Explicit cancellation remains separate.
- Validate the managed runtime against the actual offline provider request and session restart in release CI.

## 1.2.33

- Fix severe scrolling stalls with large tool-result images in Kitty-compatible terminals by preparing display-sized images once per preview size instead of repeatedly drawing the full-resolution source.
- Preserve automatic terminal protocol selection, image aspect ratio, expanded previews and the original tool-result image.
- Add a scrolling regression test and reproducible native image benchmark.

## 1.2.32

- Always batch pending steering corrections into the next model request with its tool results. Include corrections accepted during next-turn preparation.
- Remove serial steering from the UI; legacy settings and commands cannot disable batching. Follow-up delivery settings remain unchanged.

## 1.2.31

- Preserve the active model request and its cache when steering. Deliver queued corrections at the next request boundary with tool results; skip tool calls that have not started.
- Clarify Python sandbox paths, exact edit argument examples, and the equivalent direct and Python file-editing helpers. Preserve normal validation and permissions.
- Refresh the maintained DoppelClaude provider with interrupt synchronization, authoritative nested tool argument recovery, and wire-schema regression coverage.

## 1.2.30

- Fix local Ctrl+V clipboard image and text pasting by passing only parameter-free MIME types to OpenTUI.
- Add a regression test that exercises the real clipboard API without reading clipboard contents.

## 1.2.29

- Fix steering during a running tool or subagent wait so an earlier provider request cannot cancel the next response.
- Refresh the maintained DoppelClaude provider with corrected tool-continuation cancellation and Claude Agent SDK 0.3.333.
- Add an end-to-end regression check that the parent answers the new message while the original subagent keeps running.

## 1.2.28

- Paste local clipboard screenshots and images into the main prompt with Ctrl+V, including multiple attachments and queued messages.
- Keep image data separate from text and omit image bytes from PiTTy diagnostic logs.
- Ordinary terminal text paste remains available. Remote SSH clipboard images are not yet supported; use a local PiTTy session and an image-capable model.

## 1.2.27

- Route identical final-row Mermaid return edges through a shared line below the nodes, avoiding misleading side connections between neighboring boxes.

## 1.2.26

- Use the pinned PiTTy-maintained Lovely Mermaid fork for terminal diagrams, including the uppercase END parser fix, author-defined colors and visible parse warnings. Preserve the existing scroll and source controls, with Beautiful Mermaid as a fallback for unsupported diagram types.

## 1.2.25

- Render Mermaid diagrams in active theme colors.
- Increase the diagram viewport to 80% of terminal height, capped at 60 rows, and resize it without losing scroll position.
- Keep completed Markdown diagrams stable across message and widget refreshes.
- Refresh the updated DoppelClaude provider with exact registered tool labels.

## 1.2.24

- Render wide and tall Mermaid diagrams in scrollable terminal viewports rather than falling back to source code. Scroll horizontally when needed and vertically for long diagrams.
- Clarify exact MCP tool names in the maintained DoppelClaude provider to reduce rejected short-name tool calls.

## 1.2.23

- Fix interactive code-mode reliability: dynamic Python types, persistent imports, and fresh/reset sessions preloaded with re, json, pathlib/Path, os and math.
- Add regex replacement and mounted path glob helpers, structured shell results (including nonzero exit codes and detached tasks), and actionable sandbox errors. Normalize harmless optional-field placeholders without executing mixed control requests.
- Preserve old Python checkpoints with their original checker and helper set; only an explicit reset discards the old heap. Keep saved-tool validation strict and filesystem isolation intact.
- Align model-facing instructions with actual interpreter capabilities, partial host effects, output retrieval, and shell permissions.

## 1.2.22

- Refresh the maintained DoppelClaude provider to recover missing assistant text before tool calls, including long subagent waits. Update to the validated Claude Agent SDK 0.3.332 and retain the EDE steering recovery.
- Add a transcript rendering regression test for visible assistant text while a tool remains active.

## 1.2.21

- Update the managed Pi base to upstream 1.7.0, retaining immediate steering, deferred tool evidence, session recovery, cache controls and Python checkpoints. Preserve upstream streaming and settings improvements.

## 1.2.19

- Keep yielded code and child-agent status consistent across live views, inspection, and restored history. Publish deferred edits before child completion.
- Show historical cell reads without stale continuation controls and distinguish queued user input from background notifications.

- Apply user steering during model generation. Preserve follow-up ordering, compaction, and completed tool results.
- Yield running Python calls, collect their results by cell ID, and resume paused scripts without repeating completed effects.
- Bound Python output and streaming previews. Save larger results for paged retrieval after session restore.
- Expand images to the available panel width and 75% of terminal height, with responsive sizing for narrow screens.

## 1.2.18

- Open the original complete URL when clicking a wrapped Markdown link. Preserve text selection when dragging.

## 1.1.2

- Stop compaction after the first extension supplies a summary. Prevent a later compactor from doing extra model work and replacing that summary. Keep completion notifications active for every extension.
- Queue subagent notifications that would start a turn while compaction is running. Deliver them after the saved context is ready, together with pending user input. Keep pending input queued when manual compaction is cancelled or fails.
- Add offline regression coverage for competing compactors and notifications arriving during compaction, including checks against the packaged Pi runtime.

## 1.1.1

- Remove `rpiv-todo` from the recommended plugins, founder setup and both installers. Setup never uninstalls it.
- Count a plugin installed from a local checkout as installed when its package name matches. Setup no longer adds the maintained copy beside it.
- Report a local checkout that lacks required files as outdated and skip it. Setup never builds or rewrites a checkout found in settings.
- Recommended plugins: say `configure` instead of `enable`, show `update checkout` for an outdated local checkout, and list outdated checkouts in the summary.
- Register render-test cleanup in every test file, so file order cannot leak live renderers between files.

## 1.1.0

### Diffs and speed

- Show edit diffs side by side when the transcript is at least 90 columns wide: the old version on the left, the new on the right, each with its own line numbers.
- Compare model speed as one number that folds the first-token wait into the output rate, measured for a 500-token reply. A fast stream with a slow start now reads slower.
- Show the latest reply's tok/s and first-token time next to the verdict, and the median values on their own row.

### Recommended plugins

- Add **Recommended plugins** to Settings (`Ctrl+X`). It shows the founder setup plan (subagents, compaction, memory, PiTTy-BTW, curated skills and agents, tools) and installs it after you press Enter.

### Quieter notices

- Show finished `pi-bg-bash` jobs as one row (status, job id, command, run time) with the last three output lines under it.
- Show other extension messages as `· source  first line` with a short tail.
- Remove the old left border from subagent notification and question cards and from the working indicator.
- Put a collapsed tool output's preview on the same row as `expand`.

### Screenshots

- Replay tmux colours across line breaks when rendering screenshots, so they match the terminal exactly. Show only the main screen in the README.

## 1.0.0

### Quiet transcript

- Show each tool call as one row: status, tool, main argument and duration. `Ctrl+O` still expands details.
- Hide durations under 100ms. Show a timeout or wait limit only when it is over 10 seconds.
- Collapse a finished thought to `∴ Thought · N lines`. Click it to show the reasoning.
- Show user messages and the prompt as single rows.

### Agents in the sidebar

- Keep only sessions in the top bar. List agents in the right sidebar under `◆ Main`.
- Open an agent in the main view with the same layout as the main chat. Steer it, or pause, resume and stop it.
- Show the open agent's model and context in the sidebar, so only one model shows at a time.
- Show an agent's run time in both the sidebar and the agent view. A finished agent with no recorded end time shows no time instead of counting up.
- Show `Context compacted` rows in agent transcripts and restored sessions.

### Context and speed

- Show a context meter with the remaining tokens.
- Show the model's live tokens per second, marked faster, usual or slower than its median.
- Remove the Todo, session and timing blocks from the sidebar.

### Consistent dialogs

- Give every dialog the same frame, close label and hint row. Dialogs stop above the prompt, so an unsent draft stays visible.
- Show an unset subagent model as `main model`.
- Show the MCP scope as a choice and shorten the config path with `~`.

### Screenshots

- Render documentation screenshots from tmux's own cells with headless Chromium. No window opens and nothing on the desktop is captured.

## 0.8.1

### Keep input responsive across tabs and waits

- Keep delayed first-tab history, command choices, status, focus and scroll updates scoped to that tab. Recheck tab identity before deferred scrolling.
- Keep a ready tab usable when another tab's initial startup fails. Preserve the failed tab's own startup diagnostics.
- Remove the Alt+Enter follow-up shortcut and OpenTUI's default submission for that key. Keep Enter, Shift+Enter and pending-message editing, including saved legacy follow-up queues.
- With pi-subagent 0.5.26 and managed Pi, release active same-session agent waits when ordinary user input is accepted. Deliver the message while the same child processes keep running.
- Refresh older unpinned maintained skills and subagent packages during founder setup. Preserve selected forks, local checkouts, explicit refs, cache edits and unpublished commits.
- Use PiTTy-Skills 0.2.0 with seven skills and eleven unchanged model-neutral agents. Restore the ten removed skills to their private wiki sources.

## 0.8.0

### Side questions and public founder setup

- Add `pitty founders-setup` with read-only check and dry-run modes. Install the maintained plugin set, 17 curated skills and 11 model-neutral agent profiles after preparation succeeds.
- Publish the public MIT-licensed PiTTy-Skills and PiTTy-BTW packages. Remember selected forks and local checkouts across setup runs while preserving custom agents and package filters.
- Add an explicit founder setup option to first-install scripts. Prepare the supported Pi base in an isolated prefix when needed, without replacing global Pi.
- Keep DoppelClaude inactive when its settings section is absent, so installing the complete bundle does not block startup. Require the updated provider module before setup activates packages.
- Run `/btw` as a separate tool-free request. Keep temporary results, cancellation and provider continuation state separate from the main conversation.
- Preserve effective API request prefixes and cache identities where safe. Use DoppelClaude's existing native side-question request and reject unsupported or stale context.
- Keep existing session files compatible. No conversation migration is required.

### Display extension text widgets

- Display string widgets from any extension above or below the editor, with ANSI styles, wrapping and bounded scrolling.
- Apply updates while dialogs are open and tabs are inactive. Preserve editor focus and drafts.
- Clear old widgets on session changes and process stops while preserving replacement-session startup updates.
- Keep widgets out of conversation history. Existing sessions require no migration.
- Add real renderer coverage and reproducible normal, narrow and overflow previews.

## 0.7.12

### Continue older Python sessions

- Convert plain and compressed v1/v2 Python snapshots on the next `code` call. Preserve saved variables, functions, inputs, and cached tool results without requiring a reset for every old session.
- Reuse recorded results, errors, and denials during conversion. Do not repeat completed tool operations or consume old results for new requests.
- Preserve paused approvals across conversion and restart. Keep the committed state separate so abandoning a pending operation restores the correct values.
- Reconstruct direct filesystem reads through readonly mounts using current files, matching the old replay behavior. Report a specific reconstruction error and preserve the original snapshot if conversion fails.
- Keep ordinary conversation history and existing v3 checkpoints compatible.

## 0.7.11

### Preserve Python state without replaying old code

- Save Python interpreter checkpoints between `code` calls. Preserve earlier variables when files change, including after a Pi restart or an approval pause.
- Resume pending operations from their saved execution point without repeating earlier tool calls or reusing an old result for a new request.
- Require an explicit `reset=true` for old replay snapshots or incompatible helper type signatures or execution limits. Preserve the previous snapshot until reset.
- Pin and verify the interpreter dependency inside the private PiTTy runtime. Keep global Pi and interpreter installations unchanged.
- Recognize direct installer launches through symlinked paths, including macOS temporary directories.

## 0.7.10

### Use registered Pi tools inside Python code

- Route Python `code` helpers through the active Pi tool implementation, including extension overrides, validation, hooks, and cancellation.
- Let commands started inside Python `code` use `pi-bg-bash`, so accepted input can promote the same process into the background and continue the conversation.
- Convert Python dictionary arguments to ordinary JSON objects before validation. Fix bulk `edit` calls that failed with `Cannot read properties of undefined (reading 'replace')`.
- Bundle and validate the complete managed code-tool bridge, with a reproducible source-to-patch builder and checks for missing runtime modules.
- Fix the Windows compaction test's promise assertion without changing runtime behavior or timeout limits.

## 0.7.9

### Edit, cancel, and combine pending messages

- Add **Edit**, **Cancel**, and **Combine next** controls above the prompt. `Alt+Up` edits the last pending message, `Enter` saves it in place, and `Esc` restores the prior draft.
- Combine only neighboring messages with the same delivery mode. Preserve distinct submissions, including repeated identical text.
- Accept and acknowledge messages during manual and automatic compaction. Preserve rejected drafts and prevent repeated Enter before acknowledgement from submitting the same draft twice.
- Use message identities and queue revisions to prevent stale responses from restoring consumed messages. Report edits or cancellations that arrive too late without rewriting conversation history.
- Restore pending messages and compaction state when a session starts. Keep local queue controls when an explicitly selected older Pi lacks the new RPC commands.
- Bundle the matching managed Pi RPC, session, extension, and agent-core queue modules.

### Deliver input while foreground commands continue

- With `pi-bg-bash` installed, move foreground commands into its background registry when new RPC input is accepted. Keep the same process and output.
- Preserve each command's original explicit timeout deadline, including when promotion happens after part of the timeout has elapsed. Keep earlier existing deadlines.
- Retain task handles and structured output for nested code-tool calls when correcting the handoff reason.

### Show command timeouts in the correct units

- Interpret Bash `timeout` values as seconds in live events and restored history. A limit of `7200` now displays as `2h 0m`.
- Show polling windows such as `agent_wait.timeout_seconds` as **wait up to**, separate from execution limits. Keep explicit millisecond fields and decline unknown bare units.

## 0.7.8

### Automatically install the managed Pi fork on upgrade

- `pitty upgrade` now prepares a compatible, version-pinned Pi and pi-code-tool fork inside the staged PiTTy installation. The next `pitty` launch activates the update and selects the fork automatically, without another command or extra setup.
- The old-version launcher and first-run bootstrap both support the upgrade path. Missing or incompatible upstream builds fall back to the original global Pi without changing its installation or settings.
- Replace pi-code-tool imports only in PiTTy's Pi child process. The managed runtime leaves the original `pi-code-tool-autoapprove.ts`, extension registry, credentials and session files untouched, without changing the existing optional profiled-subagent update behavior.
- Bundle the audited Pi 1.5.2 and pi-code-tool 0.6.2 patches with checksums and original licenses. Validate the exact installed module hashes before staging the private runtime; detect errors and roll back staged installs.
- Keep overrides: `PITTY_USE_UPSTREAM_PI=1`, `PI_BIN`, `pitty --pi`, `PITTY_NO_MANAGED_PI=1`. Linux and macOS support the managed runtime; Windows currently falls back to existing Pi.
- Verify a cold first launch and a full `pitty -c` start against the 2.47 GB session with normal extensions. Add focused regression tests for process-local code-tool redirection and incompatible-version fallback.

## 0.7.7

### Optional managed Pi and code-tool forks

- Install the separately maintained Pi and pi-code-tool patches under `~/.local/share/pitty-forks/` using `npm run install:fork-runtime`, without replacing the global Pi executable or session files.
- PiTTy detects the managed Pi fork automatically, while `PI_BIN`, `--pi` and `PITTY_USE_UPSTREAM_PI=1` preserve explicit upstream selection.
- Preserve the existing `pi-code-tool-autoapprove.ts` registration: back it up and point it to the managed code-tool fork rather than registering a duplicate `code` tool. The global Pi executable stays unchanged, but regular Pi will also use the redirected code-tool extension.
- Verify the complete normal-extension startup on the existing 2.47 GB session, including display history and model-context preservation.

### Enforce the 500-line production source budget and reuse shared logic

- Split the seven remaining oversized production modules by responsibility: compaction telemetry, subagent target discovery, subagent transcript reading, tool/message rendering, sidebar layout, RPC transport, and child inspector. Preserve their existing public imports with small compatibility entrypoints.
- All **214 production source files are below 500 formatted lines**, including newly created and previously existing files. Add a complete source-tree size guard to the test suite.
- Fix `/` command autocomplete sizing: keep suggestions above the prompt, preserve the editor on short terminals, and hide the pending-input panel only while suggestions are active. Validate captured OpenTUI frames at 13, 20, and 30 rows.
- Ensure the PiTTy RPC display adapter never reads deferred `code` interpreter snapshots just to discard them. Keep the original session data and restore semantics in Pi unchanged.
- Centralize child control eligibility for the inspector and control dispatcher, preventing mismatched pause/resume/stop visibility.
- Share the select-row mouse calculation using OpenTUI's public APIs, removing duplicated private-property casts and ignoring out-of-bounds clicks.
- Avoid repeated expensive target projection on an unchanged 750 ms subagent refresh. Reconcile pending steering requests with the same target snapshot used for selection.
- Move startup options and tab lifecycle port types out of executable UI modules, eliminate redundant fork guard code, and resolve a compaction parser dependency cycle through standalone validation helpers. Add a runtime import-cycle guard.
- Remove unused imports without type suppression or newly introduced runtime type probing. Preserve session and component lifecycle behavior.

## 0.7.6

### Complete typed App shell decomposition under 500 lines

- Reduce `src/app.tsx` from 1,949 to **96 formatted lines**. The App entrypoint now creates the Pi client and typed signal owner, then delegates session, workflow, UI, and keyboard wiring to focused modules.
- Separate root session and editor state, app controller graph, tab/runtime scope, session projections, transcript scrolling, transcript actions, settings orchestration, startup monitoring, account-independent input actions, and keyboard bindings. Preserve runtime and lifecycle sequencing through explicit accessor ports.
- Move screen and modal property assembly to typed `AppScreenContext`, `createAppMainProps`, and `createAppDialogProps` adapters. Maintain theme-driven remounting and owner-bound dialog delivery.
- Keep **all newly extracted production files below 500 formatted lines**. Add a regression test enforcing the limit in CI.
- Use source-defined TypeScript interfaces for every new boundary. No type suppression, `any`/`unknown`/`never` casts, or runtime type probing was added. Remove unused imports and bindings instead of hiding warnings.

Validation: TypeScript typecheck, runtime build and full regression suite on Linux. The release must pass Linux, macOS and Windows CI before publication. Running PiTTy sessions are not restarted by the refactor.

## 0.7.5

### Split the app shell into typed controllers and view components

- Move core settings, extension settings, session selection and utility dialogs into separate Solid UI modules with explicit interfaces. Keep modal ordering and active-session guards.
- Extract tab activation, extension-event routing and cleanup into `tabs/tab-lifecycle.ts`, and session forking into `tabs/tab-fork-actions.ts`. Both modules remain under 500 lines. Child runtimes still start and stop at the same boundaries.
- Extract input submission, explicit slash handling, editable follow-up queuing, and abort control into `tabs/input-actions.ts`. Extract single-flight RPC refresh and scoped child roster updates into `tabs/runtime-refresh.ts`. Add regression coverage for slash submission, startup guard, and follow-up restoration.
- Extract the prompt-draft and collapsed-paste editor to `tabs/prompt-draft-actions.ts`, and background command paging/analysis to `tabs/background-actions.ts`.
- Move shared model discovery to `tabs/model-catalog-actions.ts` and message-card rendering to `ui/message-renderer.tsx`. Preserve the shared cached model list and original render identities.
- Split the conversation reducer's stable history, message-field helpers and file mutation previews into small state modules. Preserve `conversation.ts` public exports.
- Split profiled status parsing and validated file paths into `subagents/profiled-status.ts`, and extension profile markdown discovery into `config/extension-profile-discovery.ts`.
- Move the main terminal view to `ui/app-main-contents.tsx` and route all settings/session/utility overlays through `ui/app-dialogs.tsx`. Keep live values as accessors and the existing theme-driven view remount.
- Move all initial UI signals, settings values, tab registry and command catalog into the explicitly typed `state/app-signals.ts` state owner.
- Extract account selection and usage projection, sanitized footer text and sizing, inspector transcript projection, and conversation/command render selectors to small dedicated modules.
- Extract prompt-map and memory navigation plus owner-bound extension-dialog responses to `tabs/modal-navigation.ts`.
- Add regression tests for typed state defaults, extension-status sanitization, tab activation, prompt drafts, submission, and editable follow-up restoration.
- Reduce **formatted** `src/app.tsx` from 2,975 to **1,949 lines**, compared with 5,057 before the refactor series. All newly extracted production modules are each below 500 lines. Further state and callback decomposition remains possible.

Validation: TypeScript typecheck and runtime build pass. 759 tests pass, 0 fail, 1 optional PowerShell fixture skipped on Linux. All newly extracted controllers use explicit source-defined types, with no new `as any`, `as never`, `as unknown` or TypeScript suppression directives.

## 0.7.4

### Restore Windows PowerShell 5.1 installation compatibility

- On Windows PowerShell 5.1, use the supported two-argument .NET `ZipFile.ExtractToDirectory` overload to unpack the release into the unique temporary staging directory. Newer PowerShell versions retain `Expand-Archive`.
- Fix the v0.7.3 merged-branch Windows CI failure where `Expand-Archive -Force` attempted a missing three-argument `ExtractToDirectory` overload. Keep SHA256 validation, staging, rollback, plugin handling and no-mutation failure policy unchanged.
- Extend installer source regression coverage. The existing Windows executable installer fixture tests the actual staged path, version checks and rollback on CI.
- Make the RPC timeout override regression test tolerate slow macOS CI scheduling while still verifying that a 20 ms default expires and an explicit longer per-call timeout succeeds.

## 0.7.3

### Extract typed startup, session discovery and settings controllers

- Move initial Pi RPC startup, history loading, error reporting, optional-integration notices and update checks into `tabs/initial-session.ts`. Keep the same load order, progress updates, startup deadlines and active-tab guard. Expose the startup Promise and update-check environment for deterministic tests.
- Move MCP configuration, install/restart, preview/commit and native-versus-adapter selection into `tabs/mcp-controller.ts`. Preserve atomic writes and delayed activation when Pi is busy.
- Move session discovery, selection confirmation and session switching into `tabs/session-picker-actions.ts`. Keep per-instance discovery generation, queued-follow-up safeguards and cancellation semantics.
- Move compaction/subagent model and thinking settings to `tabs/extension-model-actions.ts`, with explicit exported action/port interfaces and exact source-defined level types.
- Move primary model, reasoning, theme and session-name mutations to `tabs/settings-mutations.ts`. Preserve theme rollback, viewport restoration and settings busy/error handling.
- Remove unused imports left by extraction. `src/app.tsx` shrinks from 3,700 to 2,975 lines (5,057 before the refactor series).

Validation: TypeScript and runtime build pass, with targeted controller and startup tests. No `any`, `unknown`/`never` casts, runtime type deduction or suppression pragmas were added to the new controllers. Running PiTTy instances are not restarted by this source release.

## 0.7.2

### Isolate transcript rendering, keyboard routing and monitoring lifetimes

- Extract the transcript scrollbox, message groups, startup/empty views, compaction progress and working indicator into the typed `TranscriptPane` component, preserving the existing scroll position callbacks and full command display.
- Move keyboard registration and global shortcuts into `tabs/app-keyboard.ts`, with separate modal, slash suggestion and contract modules. Keep modal precedence, Ctrl+C behavior, subagent shortcuts and native Enter passthrough for complete slash commands. Add five keyboard regression tests.
- Move Codex/OpenCode/Claude usage polling into `tabs/usage-polling.ts`, and UI refresh, spinner, heartbeat and event-loop stall timers into `tabs/ui-monitoring.ts`. Both services return cleanup functions, with the same polling intervals and no Pi child process ownership.
- Remove 57 stale TypeScript imports left by prior extractions. Preserve public helper exports and runtime wire formats.
- Reduce `src/app.tsx` from 4,503 to 3,700 lines, versus 5,057 before the refactor series.

Validation: TypeScript, runtime build and 746 unit tests pass. One optional PowerShell fixture is skipped. Source builds do not restart active Pi sessions.

## 0.7.1

### Split the main UI into typed, testable responsibilities

- Extract subagent steer/pause/resume/stop orchestration into `subagents/action-controller.ts` and model/compaction/MCP section descriptions into `ui/settings-descriptors.ts`.
- Move keyboard navigation decisions, footer hints, transcript selection snapshots, and notification-history retention to independent modules. Keep existing public app helper exports for compatibility.
- Extract the prompt editor layout, footer usage row, and notification overlay into small Solid components. Keep active session ownership, prompt dispatch, and render lifecycle inside `App`.
- Reduce `src/app.tsx` from 5,057 to 4,503 lines. No changes to running session state, RPC wire formats, or OpenTUI 0.9.2 behavior were intended.
- Add regression tests for RPC-disabled settings, MCP/memory summaries, and unavailable subagent control paths.

Validation: TypeScript and runtime build pass, 741 unit tests pass, one optional PowerShell fixture skipped. Installed Pi sessions are not restarted by this source release.

## 0.7.0

### OpenTUI 0.9.2 native renderer migration

- Upgrade both `@opentui/core` and `@opentui/solid` from 0.4.3 to 0.9.2. This is a significant change to OpenTUI's native rendering, cell/layout measurement, and incremental repainting. It is intended to address intermittent stale characters and overlapping wrapped text, but the reported intermittent host-terminal corruption could not be reproduced deterministically.
- Migrate syntax/Markdown theme styles to an explicit process-scoped `ResourceContext`, which OpenTUI 0.9.2 requires. Preserve dynamic theme switching.
- Give the fork picker more vertical room because the native renderer now clips child rows to their actual panel.
- Explicitly route wheel events over expanded tool and diff previews to the parent transcript until the user chooses nested output scrolling, preserving the existing scroll-ownership behavior.
- Add native rendering regression tests for text shrinking, wrapping, user messages, assistant output and tools.

Compatibility: PiTTy continues to launch OpenTUI through bundled Bun 1.4.4; the installer and source-release procedure remain unchanged. Keep the entire library upgrade isolated from running Pi sessions until a restart.

## 0.6.67

### Fix slash-separated model search

- Treat `/` and whitespace as search separators in the Ctrl+P model selector. A standalone `/` no longer hides every model.
- Match all query terms across provider, model ID and display name, so full paths such as `openai-codex/gpt-5.6-sol` and flexible searches such as `codex / terra` work without requiring a slash inside an individual field.
- Add both filtering and real OpenTUI tests for `/` and provider/model queries. Existing case-insensitive name search and model selection remain unchanged.
- Show elapsed background-command runtime prominently in the sidebar, compaction panel, and task-output dialog. Keep the timer visible before long command previews and freeze completed durations at their recorded end time. Added live-clock and narrow-terminal UI regressions.

## 0.6.66

### Full slash catalog and visible running commands during compaction

- `/` now offers **all** commands exposed by Pi's live RPC registry, with no hidden 24-item limit or priority-only subset. The existing bounded scroll viewport navigates the full catalog; names are alphabetical until a query ranks exact, prefix, segment and description matches.
- The compaction panel shows active background shell-task IDs, command previews, elapsed time, and a clickable row for the existing background-output viewer. Running tasks remain visible during both one-round and normal compaction. Rows are bounded to avoid repeating the viewport overflow regression.
- The separately updated one-round compaction extension v0.4.5 also captures the current session's running background commands in its token-budgeted checkpoint. This is model context, independent of the UI preview.
- Regression tests cover full command discovery and background task rendering on short and narrow terminals, including clicks and completed-task exclusion.

## 0.6.65

### Discover commands automatically without restarting PiTTy

- Add a per-Pi-client `CommandCatalogService`. On startup, active tab switches, and when slash autocomplete is open, synchronize extensions, prompt templates and skill commands through Pi's existing `get_commands` RPC. Recheck at most every 30 seconds while the slash menu is open. Keep the last good list on RPC failure and prevent concurrent duplicate fetches.
- Force a fresh query on `/commands [search]` and following a Pi restart for MCP activation. The `/skills` browser opens immediately from cache and refreshes asynchronously.
- Rank common local commands first for bare `/`. Match exact names, prefixes, colon/hyphen-separated segments and descriptions to find commands such as `/skill:...` without typing `skill:`. Allow 24 scrollable suggestions instead of limiting the chooser to seven.
- Validate remote entries and keep locally handled PiTTy commands authoritative on name collisions. Do not advertise Pi native terminal-only commands unsupported by the RPC host.
- Add regression tests for independent tab catalogs, single-flight refresh, TTL, failed RPC fallback, source precedence and search ranking.

## 0.6.64

### Extract built-in slash-command routing from the UI

- Move built-in `/` command parsing, model/session RPC actions and status/help rendering into a typed `SlashCommandController`, leaving PiTTy `App()` with one controller call and explicit UI callbacks.
- Give the controller a minimal compile-time `SlashRuntime` port, preserving Pi's default handling of unknown extension, template and skill commands.
- Use `ModelChoice` directly for `/models` instead of repeatedly casting to `Record<string, unknown>`. Keep input queue, compaction and session services from v0.6.63 intact.
- Add six regression tests for RPC ordering, UI toggles, queue-sensitive commands, navigation and unknown-command delegation.

Validation: 717 tests passed, one optional PowerShell fixture skipped, TypeScript and runtime build passed locally.

## 0.6.63

### Extract runtime controllers and fix false subagent startup labels

- Move Pi session loading/switching, prompt queue/abort dispatch, two-lane compaction state, and background/MCP status into typed controllers. Keep SolidJS view and dialog ownership in `App`.
- Consume pi-subagent >=0.5.16 live turn/tool counts and latest context usage from validated status instead of scanning child session files. New agents with completed turns no longer show `starting…` without usage.
- Keep a bounded compatibility telemetry reader for older children and load only a bounded tail when opening a subagent transcript. Do not parse giant opaque `code` result rows just to find the last usage window.
- Regression tests cover 1.5 MiB code-result rows, status validation, compaction, prompt queue/abort and callback behavior. No global Pi code or running sessions were modified.

Validation: 711 tests passed, one optional PowerShell fixture skipped, TypeScript and runtime build passed locally.

## 0.6.62

### Keep custom compaction output inside the terminal viewport

- Bound the live audit and execution lane previews to a fixed fraction of the terminal height, even while expanded, so streaming output never pushes later transcript rows off screen.
- Prevent long unbroken stream lines and progress labels from exceeding the compaction panel width.
- Render completed compaction summaries in a bounded vertical scrollbox instead of expanding into adjacent transcript content.
- Add real OpenTUI regression tests for 16-row and narrow terminals, expanded streaming, long lines and completed summaries.

Validation: 697 tests passed, one optional PowerShell test skipped, TypeScript and runtime build passed locally.

## 0.6.61

### Filter code-tool resume state before PiTTy receives it

- Add a display-only RPC history command for recognized unbundled Pi npm installations. Strip opaque `code` tool `details.state` from the serialized UI response in the Pi subprocess, while preserving the original persisted session and resumable tool data.
- Apply the same projection to live tool updates and assistant/turn completion events so they cannot retransmit large snapshots.
- Use a process-local Node loader, with no modifications to the globally installed Pi files. For unsupported Pi executables or changed RPC sources, retain the original RPC path and PiTTy display-model filtering.
- Validate a 16 MB synthetic code state: compact response under 1 KB, original response unchanged; verify end-to-end PiTTy RPC integration and full cross-platform tests.


## 0.6.60

### Reliable live subagent discovery and background command visibility

- Find running, waiting and idle profile-driven subagents from the current Pi process's validated runtime status directories, even when `agent_spawn` has been removed from the compacted visible conversation. Discover nested children by tree ID. Do not import other Pi sessions.
- Refresh live discovery every three seconds, and use the same target list for sidebar, selection and inspector. Expose active/total profile-driven targets separately from legacy runs in diagnostic heartbeats.
- Retry `pi-bg-bash` task status snapshots after a transient Pi UI delivery failure instead of marking undelivered snapshots as sent. Existing read-only command/output viewer behavior remains unchanged.
- Log active and total background task counts for diagnosis.

Validation: full suite, typecheck, runtime build, actual live Torch session PID-scoped discovery, and archived background log decoding.

## 0.6.59

### Lower long-session memory retention and runtime stability

- Drop opaque `code` tool `details.state` resume snapshots from the PiTTy display model while preserving the original Pi session data, visible output, and other metadata. A captured session contained about 691 MiB of repeated state data. Startup RPC transfers are not yet filtered.
- Update the bundled Bun runtime from 1.4.0 to 1.4.4.
- Fix Windows CI: check POSIX-only file permissions on POSIX, and retry temporary executable cleanup when Windows briefly holds files open.

## 0.6.57

- Keep sidebar timing readable at its fixed 38-column width: show dispatch latency in the Timing header and leave the second row for Turn and Tool execution.
- Keep the model picker compact by excluding the extra dispatch metric from its inline summaries.
- Add narrow-width rendering tests for both surfaces, preserving all measurements.

## 0.6.56

### Hot-path latency and measurement corrections

- Parse multi-megabyte Pi RPC messages using fragmented buffers instead of repeated whole-buffer copies.
- Index active conversation rows by tool call and user message, avoid rebuilding full assistant snapshots for every streamed token, and avoid copying the full transcript for visible-window updates.
- Merge adjacent UI text and thinking deltas without changing the raw events used for latency measurements.
- Bound live edit/write diff previews to files of at most 1 MiB, and do not read files for read-only tool calls.
- Batch diagnostic debug writes while preserving every RPC event and flushing before warnings, errors, and shutdown.
- Use the Pi turn boundary for UI-observed first-output latency. Discard stale sample versions rather than mixing incomparable measurements.
- Measure real tool execution durations instead of dividing model generation time by tool count. Record separate first-tool-appearance and ready-to-execute handoff intervals when the RPC stream provides enough information.
- Never display a previous model's speed under the currently selected model.

## 0.6.55

- Avoid parsing full tool output when collapsed. Large code and shell results now use a bounded preview, with complete output preserved on expansion.
- Defer hidden output text layout and diff-node creation until expanded. This reduces UI event-loop work around large tool results.
- Add regression coverage for large collapsed output and full output on demand.

## 0.6.54

### Subagent questions and reliable queued messages

- Show the live question and context of an `ask_parent` worker in the subagent inspector until it is answered.
- Keep repeated identical queued messages visible rather than incorrectly hiding them as duplicates of recent transcript text.
- Dispatch locally queued follow-ups individually, in FIFO order, instead of concatenating separate requests into one prompt.
- Prevent repeated Enter presses from resubmitting a draft while an RPC acknowledgement is outstanding. Clarify the distinction between accepted and delivered messages.


## 0.6.53

### Codex Fast speed and timing attribution

- Fixed missing speed, TTFT, and Turn/Tool timing under `openai-codex-fast` in the model picker. Fast-mode replies report the underlying `openai-codex` provider; PiTTy now attributes measurements to the selected provider when the model IDs agree.
- Existing samples remain unchanged because historical regular and Fast Codex measurements cannot reliably be separated. New qualifying Fast responses populate the correct picker entry.

## 0.6.52

### Model picker now shows timing and speed

- The Ctrl+P / settings model picker reads request timing and TTFT/speed stats reactively from the active runtime, so freshly recorded samples appear without reopening PiTTy. Previously the picker captured a stale snapshot and showed no timing even though the sidebar did.

## 0.6.51

### MCP hover no longer shifts the sidebar

- Hovering the sidebar MCP row now floats a tooltip-style card with the server names to the left of the row instead of expanding inline rows beneath it. Subagents, Todo, and Notifications stay exactly where they are.
- The card lists connected servers (adapter mode) or enabled servers with a Pi-manages-connections note (built-in mode), capped at six names plus an overflow line.

## 0.6.50

### Status bar fixes

- Extension status text (notably the MCP adapter's colored footer) no longer leaks raw ANSI codes into the status bar or corrupts its width math. Status is cleaned, single-line, and bounded.
- Footer overflow clips instead of drawing segments over each other (`ginclaude`, `2dc2h` artifacts).
- The key hints now step down before usage summaries are dropped, so Codex stays visible at widths that used to shed it. A missing Codex segment with no failure in the diagnostics log means the row was full (widen the terminal); with no `openai-codex` OAuth entry in `~/.pi/agent/auth.json` the segment hides until the next login.
- cswap accounts whose live usage needs a relogin show the last fetched usage marked `·stale <age>` instead of a false `claude login expired`. `usage unavailable` renders honestly, and the model keeps working through Pi's own credentials either way.

### Model list sync

- `Ctrl+P` opens immediately and syncs visibly: `syncing with Pi…` while refreshing, `sync failed — showing cached list` when Pi is unreachable (with an error toast when there is nothing cached).
- Compaction and subagent model pickers always fetch a fresh list instead of trusting the cache.
- Thinking pickers no longer offer `off` for models that explicitly exclude it (e.g. `openai-codex/gpt-6.1-sol`).
- Context windows are Pi's per-provider numbers: `openai/gpt-6.1-sol` reports 272k while the Codex entry reports 500k. PiTTy shows them as reported; pick the provider entry with the window you need.

## 0.6.49

### Symlinked agent profiles resolve correctly

- PiTTy missed frontmatter of symlinked agent profiles (the usual setup for generated profiles), so e.g. `impl-check-*` showed the shared-defaults model instead of the `profile`-pinned one. Changing shared defaults then looked ignored, because a profile pin wins over defaults by design.
- The Subagent models rows now show the true source. Setting a model or thinking level on that agent writes a per-agent override, which does take effect over the pin (verified against the extension's own resolver).
- All ten profiles (`explore`, `general`, `feasibility`, `implementation-review`, `implementer`, `debugging-duck`, plus the four `impl-check-*`) resolve and are listed.

## 0.6.48

### Compaction thinking reaches both lanes

- A compaction thinking change now writes the top-level setting and both the `audit` and `execution` lane levels. The extension's own default pins the audit lane to `medium`, so a top-level-only change never reached it and a low/high selection appeared to do nothing.
- The compaction Thinking row shows the effective level per lane, so an audit/execution difference is visible instead of implied. No restart is needed; the extension reads the file at the next compaction.
- Thinking pickers now list only levels the selected compaction or subagent model accepts, plus `off`. `xhigh`/`max` appear only when the model maps them, and a model without reasoning offers `off` alone.
- The picker names the current level and marks it when the selected model does not support it. Available models keep their `reasoning` and `thinkingLevelMap` data through the model picker.

## 0.6.47

### Built-in MCP support

- Settings' MCP section no longer reports `pi-mcp-adapter` as missing when Pi has built-in MCP (0.99+). PiTTy probes `pi mcp --help` and uses the native backend when the adapter is absent.
- Native mode edits `~/.pi/agent/mcp.json` and `.pi/mcp.json`, with Pi's own server schema; adapter-only auth fields are hidden and Pi handles HTTP OAuth itself.
- If `-builtin:mcp` remains in global or project `settings.json` (as the adapter leaves it), Settings shows **Enable built-in MCP**. It removes that entry, preserves the rest of the file, and restarts the Pi session.
- The adapter still wins when it is installed: its paths, `auth`/`bearerTokenEnv` fields, and connected-count sidebar row are unchanged.
- With built-in MCP, the sidebar shows `🔌 MCP <enabled> servers` (plus disabled count) and lists the enabled names on hover, noting that Pi manages connections because it does not expose live state to the host.

## 0.6.46

### Thinking level for extension settings

- **Compaction model** now opens a Model/Thinking screen. The thinking row writes `one-round-compaction.json`'s top-level `thinkingLevel` and preserves per-lane overrides and every unrelated key; lane overrides that change the effective value are named on the row.
- Opening a **Subagent models** profile now shows its Model and Thinking level. Picking either writes `subagentProfiles` for the scope that currently supplies the effective value, preserving the other key.
- Thinking levels are `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, and `max`; the current value and its source are shown before opening the picker.
- The shared thinking selector accepts extension levels (`off` included) without changing the active-session effort selector.

## 0.6.45

### Current selection in extension model pickers

- The model picker opened from **Compaction model** or **Subagent models** now names the value it edits (`explore: opencode-go/muse-spark-1.3-contributor · thinking low · global`) instead of relying on the highlighted list row alone. This stays accurate when the current model is not in Pi's available model list.

### MCP status in the sidebar

- The sidebar shows `🔌 MCP <connected>/<enabled> connected`: green when every enabled server is connected, yellow for a partial connection, red when a server is failing.
- Hovering the row lists the connected server names, with a short hide delay so moving onto the list keeps it open.
- A bundled `mcp-observer` extension forwards `pi-mcp-adapter`'s structured status snapshot to PiTTy. The adapter's footer status supplies counts while its deferred startup path reports configured servers without connecting them, so the row still shows the configured total and `0 connected` instead of disappearing.

## 0.6.44

### Extension model settings

- Settings gained **Compaction model**: picks the model `pi-one-round-compaction` uses for the next compaction by writing `one-round-compaction.json` in the Pi agent directory. Thinking level, lane overrides, and every unrelated key are preserved.
- Settings gained **Subagent models**: lists shared defaults plus every discovered `@mistrjirka/pi-subagent` profile with its effective model, thinking level, and source. Picking a model writes `subagentProfiles` in `settings.json` and applies to the next spawned child.
- Project-level `.pi/` configuration is updated when it already defines the value; otherwise the global file is updated. Writes are atomic and never rewrite a stalled or malformed JSON file.
- The compaction summary reports lane overrides, so a top-level model pick is not mistaken for the model a lane actually uses.

### Recommended packages

- Installers now recommend `pi-subagent`, `pi-one-round-compaction`, `@juicesharp/rpiv-todo`, `pi-web-access`, `pi-diet-semble`, and `pi-hermes-memory`. `pi-hermes-memory` was previously only detected, never offered.
- `pi-mcp-adapter` remains supported and installable from Settings > MCP servers, but is no longer recommended automatically.

## 0.6.43

### Claude profiles and cache diagnostics

- Detect cswap profiles and show usage for the account selected by Pi instead of the default Claude login.
- Add a Settings selector for cswap accounts. Explicit selections apply to new Pi processes.
- Add a conservative warning for large, unexpected Claude cache rewrites.


## 0.6.41

### Usage trackers move to the status bar

- Claude subscription limits now sit next to Codex and OpenCode Go in the footer: `claude 77%·1h13m` for the 5-hour session, `codex 45%·4d22h`, `oc 2% 3%·2d11h 1%`. The Claude tracker appears when the `pi-doppelclaude` provider package is detected, reads Claude Code's own credentials without ever refreshing or writing them, and shows `claude login expired` when Claude Code has not refreshed the token yet.
- Usage no longer occupies sidebar rows. The block cost 16 of 44 rows, 8 of them OpenCode Go alone (three windows, each with its own `+X%/day` pace line). Freed rows go to subagents, todos and notifications.
- The footer sheds detail as the terminal narrows, in a fixed priority: the least-used OpenCode window, then the next one, then the Codex summary, then OpenCode, then everything except the single tightest limit. It never wraps or pushes the status text or key hints off-screen. Limits at or over 80% render yellow; critical limits and windows predicted to run out before reset render red.
- Claude limits refresh on the same 5-minute cadence as the other trackers, backing off to 30 minutes when the upstream endpoint rate-limits.
- The footer hint ladder gained a middle tier, so `ctrl+r requests` and `ctrl+t effort` remain visible from 120 columns instead of disappearing at 110.

Validation: typecheck, the full 639-test suite, and real-pty checks at 140, 120 and 100 columns confirming a single footer row with the sidebar usage block removed.

### 0.6.41 follow-up

- The Claude credentials test compared a POSIX path literal against `path.join`, so it failed on Windows CI while passing on Linux. The test now builds both sides with `path.join`; behaviour is unchanged.

## 0.6.40

### Honest throughput numbers

- Measure model throughput over the streamed window (first to last token) instead of up to the end of the request, and only record a sample when the reply actually streamed. Buffered, burst and very short replies used to collapse that window and produced impossible rates: recorded medians above 10k tok/s and single samples up to 704k tok/s.
- New samples carry a version marker, and the picker's medians prefer them. History recorded with the old method stays as a fallback only until a model has new samples.
- Stamp event arrival when the RPC stdout chunk is read, before parsing and dispatch, so TTFT and throughput no longer include PiTTy's own stall time.

### Responsive model picker

- Opening the picker no longer re-reads and re-parses the metrics history once per model on every render, and per-model timing stats are computed once per model-list or history change rather than per keystroke. Measured in a real pty run: picker open 531-633ms to 108ms, CPU while typing about 610ms to about 70ms.
- The metrics history is cached by file stamp (mtime, ctime, inode, size) and stays correct across the temp+rename writes other PiTTy instances make.

### Stall diagnostics

- A 100ms event-loop probe logs `ui.event_loop_stall` for anything at or above 250ms and reports the worst stall since the previous heartbeat as `worstEventLoopStallMs`, so reported lag can be matched to a timestamped stall in the run log.

### Also in this release

- Child notifications distinguish cumulative, generated and context tokens.
- The subagent inspector shows the actual command being executed and the effective timeout.

### Validation

- `npm run check` now runs the complete test suite. It previously listed files by hand and skipped 13 of them, including every suite covering the changes above.
- Typecheck, the full 619-test suite, the runtime build and the launcher `--help` path were verified before release.

## 0.6.39

### Fix wide-terminal startup stalls

- Stop normal UI projection from scanning every historical profiled-subagent runtime directory. The global temp runtime store cannot reliably associate orphaned completed runs with the current Pi conversation, so historical fallback discovery is now explicit instead of the default.
- Memoize the sidebar's derived subagent targets so layout/render passes do not repeat filesystem-backed discovery until their reactive inputs actually change.
- This fixes the reproducible width-dependent black screen: on the affected machine, a 140-column launch spent about 18.9 seconds before ui.mount; the fixed path mounts in about 0.08 seconds under the same conditions.
- v0.6.38's prebuilt runtime remains in place. Upgrading from v0.6.38 to this release also runs the v0.6.38+ installer, ensuring installs that originally reached v0.6.38 through the older v0.6.37 upgrader finally receive the generated dist/ runtime.
- Correct the prebuilt runtime itself to use OpenTUI Solid's documented Bun build plugin. v0.6.38 used plain bun build, which could compile Solid JSX incorrectly and crash before mount; v0.6.39 builds with @opentui/solid/bun-plugin.
- Correct plugin builds now carry a runtime marker; markerless dist/ output from an older installer is ignored and safely falls back to the fixed source path.

Validation: focused subagent tests, full typecheck/unit suite, runtime build, and a real wide-terminal launcher smoke.

## 0.6.38

### Faster cold launch and automatic subagent refresh

- Install and upgrade now prebuild PiTTy local TypeScript/TSX runtime. Normal launches use the built JavaScript entrypoints, moving Bun transpilation out of the interactive startup path while retaining source fallbacks for development checkouts.
- The launcher passes the install root into the built runtime so bundled code still resolves PiTTy non-bundled extension assets correctly.
- pitty upgrade refreshes an already-installed git:github.com/mistrjirka/pi-subagent package after staging PiTTy, so existing Git installs receive the startup-handshake fix automatically. The optional package is not installed when absent.
- POSIX upgrades now preserve the recorded plugin mode through PITTY_PLUGIN_MODE, matching the Windows installer behavior.

Validation: runtime build and launcher smoke, typecheck, installer/upgrade focused tests, and the complete unit suite.

## 0.6.37

### Slow RPC responses and runaway diagnostic logs

- Increase PiTTy's default RPC response timeout from 30 seconds to 60 seconds so extension-heavy or temporarily busy Pi sessions do not falsely appear disconnected. Explicit per-call startup/history deadlines remain authoritative, and automatic-compaction timeout pausing is unchanged.
- Bound PiTTy's own diagnostic output to 64 MiB per run log and 256 MiB of retained diagnostic files. Long-running sessions now stop adding to a full run log, and startup prunes older diagnostics by both file count and total bytes.
- The recommended @mistrjirka/pi-subagent Git runtime was fixed upstream so only the initial child prompt handshake gets a 60-second startup window; ordinary child RPC calls remain at 10 seconds. Fresh plugin installs receive the fix automatically; existing Git installs can refresh with: pi update git:github.com/mistrjirka/pi-subagent

Validation: typecheck and the complete unit suite pass.

## 0.6.36

### Interrupted subagent retries render as one thinking section

- Profiled child transcripts now retain Pi session entry identity, parent identity, and assistant stop reason alongside the existing exact `messageSeq` identity.
- A thinking-only assistant attempt that ended with `stopReason: error` is folded into the immediately following assistant retry only when the retry is its direct Pi parent-child continuation and the assistant-message sequence is adjacent. The successful retry keeps its own identity and the merged Thinking header is marked `retry`.
- The fold is structural only: no text equality, substring matching, or heuristic similarity is used. Errored thinking separated by another parent boundary remains a distinct turn.
- Live `events.jsonl` rows inherit the persisted stop/entry metadata by exact `messageSeq`, so the same rule works when the inspector is stream-backed.
- Regression coverage reproduces the real SBHG-Buddy runtime-review failure shape and includes a negative boundary case. The captured `@pax` session now renders the interrupted + retried reasoning as one thinking row while preserving later legitimate reasoning turns.

Validation: full `npm run check` passes, including typecheck and the complete unit/UI suite.

## 0.6.35

### Subagent streaming uses identity instead of text heuristics

- Profiled assistant stream rows now reconcile with persisted child-session messages by an exact assistant `messageSeq` plus block identity from `@mistrjirka/pi-subagent` 0.5.5. Final answers and thinking are no longer matched by substring/equality guesses.
- Repeated block ids such as `think-0` stay distinct across assistant turns, and distinct blocks with identical text remain distinct rather than being collapsed by content.
- Live rows keep stable ids through live → finalized transitions; persisted session content enriches/finalizes the same logical message instead of creating a second answer/thinking row.
- Older untagged profiled streams use a conservative chronology fallback: completed answer text stays session-authoritative, while streamed plaintext thinking is used only where it can be placed without guessing identity.
- The existing 0.6.31 live wire-order/tool re-anchoring and recursive subagent-tree behavior are preserved. Legacy `npm:pi-subagents` artifact parsing is unchanged.
- Regression coverage includes the real previously broken SBHG-Buddy shape: repeated `think-0` turns, interleaved tools, a long final answer, and live→completed row identity. The old v0.5.4 capture now produces exactly one 7,912-character answer at the final row.

Best results require `@mistrjirka/pi-subagent` 0.5.5; older profiled runtimes remain readable.

## 0.6.34

### Live subagent thinking no longer renders twice

- Live stream reconciliation now removes every exact persisted copy of the same thinking/text field instead of stopping after the first match. This covers Pi sessions that expose the same completed assistant snapshot more than once while `events.jsonl` is still live.
- An exact adjacent assistant-twin guard runs after live wire-order reconciliation. If two identical assistant rows still survive (including two live stream groups with different block ids), PiTTy keeps one canonical row; tools and non-identical assistant content are untouched.
- When one twin is the live stream row, that row wins so its wire position and future growth remain authoritative.
- Added regressions matching the reported duplicated Thinking-panel shape and a second duplicate-stream-block case.

Validation: full CI on Linux, macOS, and Windows before release.

## 0.6.33

### Recursive subagent tree follow-ups

- Nested profile-driven descendants no longer fall through the legacy nearest-time ownership heuristic, so a grandchild cannot appear under a root/main spawn card that did not create it.
- Ambiguous duplicate parent ids from older runtimes now stay flat consistently instead of being attached to whichever matching parent happens to render first.
- Sidebar implicit selection follows the first rendered tree row instead of the old flat newest-first target list.
- Inspector default selection, F6 cycling, Ctrl+I selection, and replacement selection after a child disappears now all follow the same tree order as the sidebar.
- The subagent chooser now renders the same `├─ / └─` delegation hierarchy instead of flattening rows, and its stale “Active first” hint has been replaced with an accurate tree-navigation hint.
- Added regressions for ambiguous ancestry, root-card ownership, and chooser hierarchy.

Validation: typecheck and the complete unit suite pass on Linux, macOS, and Windows.

## 0.6.32

### Recursive subagents are shown as one tree

- The right sidebar now reconstructs profile-driven delegation from the runtime's existing `treeId`, `agentId`, and `parentAgentId` metadata. Top-level agents stay in the normal recent-run order, while descendants remain contiguous under their parent and keep launch order instead of jumping around as activity changes.
- A subagent inspector now shows a breadcrumb such as `Main › @cai · implementer › @theo · explore`, with a direct parent link for moving back up the delegation tree.
- `agent_spawn` calls inside a subagent transcript bind to their actual direct child. Clicking the inline child opens that child's trace, so recursive delegation is navigable without flattening grandchildren into the main conversation.
- Main/direct spawn cards remain owned by the agent the main session actually spawned. When `pi-subagent` supplies subtree counters, the card shows a compact descendant summary instead of pretending each grandchild was spawned by main.
- Single profile-driven spawns no longer repeat the same child once in the card header and again in a three-line `Subagents` block; the header keeps a compact `inspect` action. Multi-child workflow cards retain their child list.

### Display correctness fixes

- Profile-driven spawn ownership now prefers exact control-directory or tree/agent identity before the legacy timestamp heuristic, preventing recursive children from attaching to the wrong spawn card.
- Spawn cards understand `agent_spawn.prompt` as the delegated task gist; previously only legacy `task` was recognized, so profile-driven tasks could disappear from the card.
- Waiting/resident child rows no longer label the status heartbeat as “last activity.”
- Ambiguous same-id ancestry from older runtimes fails flat rather than inventing a parent relationship.
- Recursive sidebar detail rows align with their tree prefix instead of visually snapping back to the root column.

Validation: typecheck and the complete unit suite pass on Linux, macOS, and Windows.

## 0.6.31

### Live subagent chronology follows the actual wire

- PiTTy no longer discards live stream history after 400 events. The stream is already byte-bounded, and early plaintext thinking may exist only there, so the first reasoning block now remains visible throughout normal long-running subagent work.
- Completed session-backed tool rows are re-anchored to their live `tool_start` positions before rendering. Thinking/text from `events.jsonl` therefore stays between the tools where it actually happened instead of accumulating at the bottom of the inspector.
- Same-millisecond live rows use stream wire order as the tie-breaker, while session-only task/steer/custom messages keep their timestamps and rich tool rows retain outputs, diffs, and details.
- Exact persisted/live assistant twins are still deduplicated, but only after the stream fold completes so removal cannot invalidate in-flight tool indexes.
- Added regressions for the reported task → thinking → tool → thinking → tool → thinking ordering and for a 450-event thinking block retaining its first chunk.

Validation: typecheck and the complete unit suite pass on Linux, macOS, and Windows.

## 0.6.30

### Live subagent final answers render once

- While a profiled subagent is still live, PiTTy now treats the live `events.jsonl` stream as the owner of an exact assistant-text twin already persisted in the session. The earlier persisted copy is removed, so a final answer is shown once at its streamed wire position instead of once before the tools and again after them.
- Deduplication is exact after whitespace normalization and removes only the newest matching persisted field, preserving legitimate repeated earlier assistant messages.
- Added a regression reproducing the observed `No concrete findings.` duplication with a tool call before the final streamed answer and asserting a single final answer in tool → answer order.

Validation: covered by the new regression plus the existing profiled-stream suite and repository CI.

## 0.6.29

### Subagent detail correctness batch

- Interleaved stream order: the subagent fold now emits thinking/text and tool items in `events.jsonl` wire order, so `think → tool → think → tool` renders like the main chat instead of all thinkers first.
- One row per tool call: a live stream twin no longer doubles the session row for the same call — the session row is authoritative once it renders the call, the stream row covers only the in-flight window.
- Finished runs open at the top: the inspector pins finished/stopped/unresponsive transcripts to the first thinking section instead of the tail (live runs still tail-follow), via scroll-on-open plus a declarative sticky-start.
- Previous-session fallback: finished runs are still listed with session-backed transcripts after a PiTTy restart, even with no spawn tools in the reloaded conversation; same-controlDir runs dedupe, distinct runs never merge.
- Same-id runs never merge: target identity leads with control dir/runId, so a nested grandchild sharing its ancestor's bare id renders as its own row with its own transcript; routing still uses the bare direct-child id.
- Edit expansion on subagents shows Changes: stream-built tool items now backfill diff/diffPath/details from the session's `toolResult`, so the Changes section renders as in main chat.
- Idle residents stop advertising stale context: `idle`/`waiting` rows keep the tool count but drop the frozen window-usage number, in the sidebar, spawn groups, and the inspector header — mirroring the earlier resident-age removal.
- Screenshot proof: four genuine 1400×1028 captures (`subagent-interleave`, `subagent-inline-header`, `subagent-finished-top`, `subagent-restart`, each with `.ansi`/`.html` source) under `docs/screenshots/`.

Requires `@mistrjirka/pi-subagent` 0.5.1 for whole-tree id uniqueness (ancestor-chain seeding); PiTTy degrades gracefully on older runtimes.

Validation: 141 + 132 tests passing across the two focused suites, typecheck clean; every behavior change carries a regression test proven to fail on the previous code.

## 0.6.28

### The inspector header takes one row instead of five

- Context, Model and Thinking were stacked as a label row plus a value row each, so three short fields cost five rows above the transcript — and the model name was clipped to 32 characters while most of every row sat empty. The shared `ModelContextRows` gained a layout variant: the sidebar keeps the stacked form its narrow column needs, and the inspector renders one row, `Context <value> · N% used`, `Model <value>`, `Thinking: <value>`, with per-field caps so one long value cannot crowd out the others.
- A field with no value is omitted rather than shown as a dash, so a child with no window data collapses the whole block instead of spending rows on `—`. The sidebar keeps its existing placeholders and its rendered output is unchanged.

Validation: 469 tests, 1 skipped, 0 failures; typecheck clean; type-escape scan clean.

## 0.6.27

### Subagent rows tell the truth about time and life

- A resident or parent-waiting child no longer prints an age. That timestamp was only when the child last wrote its status file, which reads as though it had just done something; these rows now name the state on their own. Working rows keep the age, where it means last activity next to the current tool, and the grouped spawn rows follow the same rule.
- A child whose owning Pi process is gone no longer reads as live. A child cannot outlive the process that spawned it, but its heartbeat stays fresh for two minutes after that process dies, so after a restart some children read `resident` while their siblings read as finished. Liveness now also requires the owning process — the pid in the `<owning-pid>-<agent>-<random>` control directory name — to still exist, so orphans read `unresponsive` immediately. The heartbeat still bounds liveness, and a directory without a pid segment keeps the heartbeat-only behaviour.

Validation: 468 tests, 1 skipped, 0 failures; typecheck clean; type-escape scan clean.

## 0.6.26

Everything here comes from a review of the inspected-child path and the transcript, prompted by four user reports: copied text coming from the wrong message, a child's thinking never visible, tools rendered without their description, and overlapping text.

### Copying what you selected

- Ctrl+C copied text from a different message, usually one above, when the answer was still streaming. opentui stores a selection as row/column coordinates and re-resolves them against the nodes' current buffers and positions, so a stream chunk, a markdown finalize, the streaming-to-final node swap or a collapse between mouse-up and Ctrl+C changed what the selection meant. The transcript now snapshots the selected text when the selection finishes (after the final selection walk) and the copy path prefers that snapshot, gated so the prompt editor keeps its own path. This is a mitigation; coordinate-based selection state belongs to opentui, and a chunk landing between the final walk and mouse-up can still be cached stale.

### Child transcripts no longer reshuffle, and stop losing data

- Item ids embedded the position inside the tail slice and fell back to `Date.now()`, so every poll invented new ids and every row was destroyed and recreated: scroll jumps, collapse flips and overlap while relaying out. Ids now derive from stable content fields, and stream text is keyed by its `(runId, blockId)` group instead of a counter that restarted on each read.
- A stopped child's streamed thinking was discarded, even though it is the only plaintext reasoning that exists — most providers persist thinking as encrypted reasoning with empty plaintext. The stream is now read for stopped runs too, merging growth into the persisted items instead of rendering the same text twice.
- Stream-created tools hardcoded empty arguments, so they rendered as a bare `TOOL · read`. Arguments and output are backfilled from the session file's tool call and result for the same tool call id.
- "Is this a subagent tool?" existed in three copies that had drifted apart: a `task_*` tool rendered as an agent but owned no target, and a `workflow_*` tool grouped without the agent tone. One shared rule now answers for all three sites, and a family row with no derivable summary falls back to its arguments preview instead of showing neither.

### Honest data

- Parses were cached on modification time plus size, which serves a stale parse after a same-size rewrite; cache keys now mix the tail content.
- Thinking deltas were deduplicated with `endsWith`, silently dropping legitimate repeats, and any event type merely containing `thinking` or `reasoning` was routed into the thought stream.
- Non-tool inspector rows no longer resolve a clock of epoch 0, a `timeoutMs` value is no longer reinterpreted as seconds, and the children badge prefers the spawn arguments over coincidental JSON in the output.
- The unchecked `as unknown as` casts at the event boundary are replaced with the file's existing record and field guards.

### Overlapping text

- Sidebar rows computed their usage line and height in closures, so both froze at creation: a child that began reporting tool activity kept the shorter height, and its third line overlapped the next row or left a blank slot. Both are reactive now.
- `MessageView` set `visible` from an effect and from JSX; the two writers disagreed for a frame on every transition, so both alternatives could be visible at once or neither. JSX owns `visible` now, while the markdown nodes keep the imperative content update they need in order to re-parse their blocks.

Validation: 467 tests, 1 skipped, 0 failures; typecheck clean; type-escape scan clean.

## 0.6.25

### Subagent identity

- A subagent's type is now visible everywhere its identity is shown. A profiled child with a custom label rendered as `@ron — pitty-install-plugins`, so its type (`implementer`) appeared nowhere and only runs without a custom label showed one. It now renders `@ron · implementer — pitty-install-plugins` in the sidebar, in spawn group rows, on the spawn cards, in the inspector header and in the subagent selector.
- The type is the short prefix and the descriptive label follows it, so the sidebar's 31-character row clip truncates the label and never the type.
- The spawn card had its own copy of that identity rule and dropped the type the same way; it now keeps it.

### Sidebar header

- `Subagents (N active)` no longer loses its count to the `Ctrl+I · Ctrl+Down inspect` hint sharing the row: the count is unshrinkable, so the hint is what clips, and the hint is single-line so it cannot wrap the fixed one-row header.

### Screenshot fixture

- The main screenshot's sidebar shows active subagents instead of "no async subagents", so the documented view matches what the sidebar shows while children work.

Validation: typecheck passed; the complete local suite passed with 439 tests, 1 skipped, 0 failures; the new sidebar header test fails without its fix.

## 0.6.24

### One-round compaction stream window

- The live one-round compaction panel shows more of the streamed lane text: the collapsed window keeps 6 rows (an ellipsis row plus the newest 5 lines) instead of 3, and the expanded window 18 instead of 12.
- The window still reserves exactly the rows it draws, keeps the newest lines and clips the remainder, so a taller box cannot overflow its lane.

### Recommended packages

- The installer's recommended Pi packages are now PiTTy's own: `git:github.com/mistrjirka/pi-subagent` and `git:github.com/mistrjirka/pi-one-round-compaction` replace `npm:pi-subagents` and `npm:pi-smart-compact`. Todo and MCP adapter are unchanged.
- Each replacement is single-choice: the installer skips our package when its alternative is already installed, so no machine ends up with two competing child-agent runtimes or two compaction engines. The legacy runtime and the alternative compaction engine remain supported and documented with their install commands.

Validation: typecheck passed; the complete local suite passed with 433 tests, 1 skipped, 0 failures; the installer fixture suite passed with 6 tests and 0 failures; `sh -n install.sh` reported no syntax errors.

## 0.6.23

### Truthful subagent state

- A finished child keeps its real state. Only a non-terminal run whose heartbeat has stopped becomes `unresponsive` (renamed from `stale`); terminal states pass through untouched, so a successful child reads `finished` instead of being relabelled as if it had died.
- Liveness needs a fresh signal on both paths: a run with no status file may only claim to be live while its spawn tool item is genuinely in flight and recent. Previously a frozen spawn-time `running` could outlive the run, so every earlier child looked alive after a restart.
- No view prints `working` or `starting…` for a state that is not working. A resident (idle) child reads `resident`, no longer shows a spinner, and no longer restates its state on the usage line; its sidebar row collapses to two rows instead of leaving a blank third.

### Live child streaming

- A running child's thinking, assistant text and tool calls stream into the subagent detail page, fed by the `events.jsonl` tail that `@mistrjirka/pi-subagent` 0.4.4+ publishes. The reader is liveness-gated, so once a child settles the session file is the sole authority and completed content never renders twice.
- Reads are bounded to a tail and cached by modification time and size, and only happen while the detail page is open.

### Parallel spawns grouped

- A contiguous batch of two or more spawns collapses into one card — `◇ Agents ×N` plus a single row per child — with a `▸ spawn cards` toggle that expands it back to the individual cards. A four-way batch drops from roughly 36 rows of chrome to five.
- A single spawn, a spawn owning no targets, and any non-spawn item between spawns keep the existing rendering, so failed spawns stay visible.

### Skills

- `/skills` lists every skill Pi reports with its description and origin, filters as you type, and sends the highlighted one on Enter; Esc closes without sending. `/commands` is unchanged.

### Subagent detail page

- The detail page shows the subagent's own model and its `used / limit` through the same Context/Model rows as the sidebar, the header uses one friendly state vocabulary with the shared animated working indicator, and a child's elapsed timers tick while it is active.

### Compatibility

- Live child streaming needs `@mistrjirka/pi-subagent` 0.4.4 or newer, the release that publishes the stream. Everything else is independent of the runtime, and legacy `pi-subagents` handling (workflow, mission, transcript, pause/resume/steer/stop) is unchanged.

Validation: typecheck passed; focused subagent/UI suite passed with 256 tests and 0 failures; the complete local suite passed with 433 tests, 1 skipped, 0 failures.

## 0.6.22

### Profile-driven subagent identity and telemetry

- Profile-driven (`mistrjirka/pi-subagent`) children now show their identity wherever they appear — the sidebar row, the inspector, and the `agent_spawn` tool header — as `@agentId — label` instead of the bare profile name or the raw tool name.
- Context-window usage is read from the child session's newest assistant turn (`input + cacheRead + cacheWrite`) and shown as `used / limit` once the model catalogue is warm, falling back to a plain token count instead of `starting…`.
- "Last activity" uses the child session's newest progress timestamp instead of the extension's ~200 ms `updatedAt` heartbeat, so it no longer renders `unknown`.
- Session snapshots are memoized by path, mtime, and size, so a long child session is not re-read on every sidebar render.

### Profile-driven subagent liveness

- A profiled run is reported as live only while its status heartbeat is fresh (2 minutes) and its `status.json` still exists. Previously every finished child looked alive after a restart, because the extension removes its control directory when the hosting Pi process exits.
- An abandoned run whose heartbeat has stopped is reported as `stale` instead of `running` or a fabricated `completed`, and the subagent selector groups it separately.

### Subagent notifications in chat

- A `subagent-notification` completion renders as a bounded card — identity, status, model and usage, a one-line result preview with an `N more lines` hint, and the session path — instead of dumping the whole JSON payload (capped at 2000 lines / 50 KB) into the transcript.

### Conversation tabs

- The close button on the initial conversation tab now works once a second tab exists. It was rendered but silently ignored, so the first `×` a user ever saw did nothing.

Validation: typecheck passed; focused tabs/subagent/UI suite passed with 208 tests and 0 failures; the complete local suite passed with 401 tests, 1 skipped, 0 failures.

## 0.6.21

### Current one-round compaction protocol

- Updated the `pi-one-round-compaction` integration for progress v2 and completion details v6: live compaction now shows `audit` + `execution`, preserves the plugin's derived output-budget metadata, and no longer lets v2 machine-readable status JSON fall through to the generic status line.
- Historical progress v1 and details v2/v4 remain readable for older sessions, isolated behind their original wire versions.

Validation: typecheck passed; focused compaction/UI coverage passed with 127 tests and 0 failures. The complete local suite retained two unrelated baseline failures that reproduce on untouched `origin/main` (POSIX installer fixture and RPC startup-timeout timing test).

## 0.6.20

### macOS profiled-subagent control paths

- Fixed profile-driven subagent discovery and steer/stop controls on macOS, where the system temp directory can resolve through an OS alias such as `/var` → `/private/var` or `/tmp` → `/private/tmp`.
- The safety boundary remains strict: only a temp-root alias is accepted; symlinked `pi-profiled-subagents-*` runtime roots and symlinked control directories are still rejected, and control directories must remain direct children of the expected runtime root.

Validation: focused PiTTy integration/UI/subagent suite passed (202 tests, 0 failures), and the full CI matrix passed on Ubuntu, Windows, and macOS.

## 0.6.19

### Profile-driven subagents

- Added first-class PiTTy support for `mistrjirka/pi-subagent`, including root and nested child discovery, live status, waiting-on-parent state, transcript/session metadata, steering, and stop controls.
- Profile-driven children intentionally do not expose PiTTy's legacy pause/resume actions because that runtime does not implement those semantics.
- Detection recognizes both a future `@mistrjirka/pi-subagent` npm install and the current `git:github.com/mistrjirka/pi-subagent` package source.

### Legacy compatibility

- Existing `pi-subagents` support remains intact, including workflow/mission child reconstruction and pause/resume/steer/stop controls.
- Documented that the old and new subagent runtimes should be enabled one at a time rather than loaded together.

Validation: PiTTy typecheck and focused integration/UI/subagent suite passed (199 tests, 0 failures); real Pi 0.85.1 foreground and nested `ask_parent`/resume smokes passed with only the new runtime enabled.

## 0.6.18

### Subagent context-window usage

- Running and finished subagents now show how much of the context window is used (`168K / 1M`) in both the sidebar and the subagent inspector, replacing the cumulative token total. The cumulative total re-counts every re-sent turn, so it overstated usage; the figure shown is the live `window` (input + cache-read tokens of the latest turn), preferring the active step over the run.
- When the context window or its limit is unknown (older runs without that data), both views fall back to the cumulative token count rather than hiding the number.

### Compaction lane keeps its tail

- A long streaming summary inside the compaction lane no longer pushes the lane tail off the bottom of the pane: each streamed line now renders as its own fixed-height row, so the last few lane rows stay visible.

### Consistent token formatting

- Token counts now use one shared formatter, so a million renders as `1M` instead of `1.0M`, and the compaction and subagent views agree.

Full suite: 391 tests — 391 pass, 1 skip.

## 0.6.17

### Compact sidebar

- The Codex and OpenCode Go usage blocks now use one row per window (`7d 10% · resets 6d 5h`). The separate reset row, the redundant `(NN% left)` percentage, and the `avg 0.0%/day` filler rows are gone.
- The runout row appears only when a runout is predicted, and warns with `⚠ runs out 2h` when it would land before the window resets; the daily pace row appears only when meaningful (`+10.0%/day`).
- The sidebar pane is 38 columns instead of 42 (content clip 32 instead of 36), returning four columns to the conversation.

### Collapsed thinking shows the tail

- A collapsed thinking block now previews the end of the thought instead of the beginning. The preview is sized to the visible conversation width (reserving the sidebar on wide terminals), so the terminal's right-edge clipping can no longer hide the tail.

## 0.6.16

### Live subagent progress

- A running pi-subagents child reports its resolved model, the tool it is currently running with elapsed time, tool/turn/token counters, and a truthful last-activity time again. pi-subagents moved this data into a new live child projection and left the older per-child fields sparse; PiTTy kept reading the old fields, so a running child showed `unknown` for its model and a stale activity time.
- Background (`async: true`) workflow children report the live model, current tool and context window as well: parent workflow steps inherit the matching child run's metadata, and `contextLimit` now maps to the context window instead of rendering `ctx?`.
- A metadata-poor duplicate row (for example a mission row carrying only a heartbeat) can no longer shadow the model- and transcript-bearing row for the same child.

### Live subagent transcripts

- A running foreground workflow child shows its transcript in the inspector instead of "No transcript has been written for this subagent yet." until it finishes. Child session and transcript artifacts are attributed only on a unique, time-windowed match, so ambiguous same-agent siblings fail closed and show live activity instead of a guessed transcript.
- The inspector also shows a live activity line for an active child that has no transcript artifact yet.

### OpenCode Go usage

- The sidebar shows OpenCode Go subscription usage next to the existing Codex block: 5-hour, weekly and monthly utilization with reset countdowns, plus the same pace/runout line once enough history has accumulated. It appears only when an `opencode-go` credential is present and authorized, and stays hidden when the credential is missing, the account is not entitled, or the request fails.

### Hardening

- Upstream-provided child metadata (agent, label, status, model, thinking, tool, path, error) is now sanitized before rendering in the subagent inspector, matching the existing sanitizer boundary used by the conversation and sidebar.

## 0.6.15

### Live compaction and timing

- The live one-round compaction panel can expand to show a bounded 12-line tail for each lane and collapse from the same header control; `Ctrl+O` includes it with other detail toggles.
- Tool timing now uses the median model-call Turn duration divided by each call's positive tool count, while raw tool execution timing remains separate.
- Serialized one-round progress frames and the current versioned completion details are validated without replacing Pi's native compaction.

## 0.6.14

### Timing, controls, and transcript layout

- Timing now reports per-LLM-call Turn duration separately from tool-call timing, making model and tool performance easier to compare.
- Added pause, resume, and stop controls for subagents, plus fork compatibility with `pi-rewind`.
- Compaction telemetry and boundary handling now stay compatible with the current Pi workflow.
- Expanded output follows the transcript first, with improved scrolling and tab layout; native screenshots cover the relevant terminal views.

## 0.6.13

### Pi executable resolution

- PiTTy no longer silently overrides the user's Pi executable with its bundled Pi CLI. When `PI_BIN` is not set, the launcher now lets Pi resolve `pi` from `PATH`, while explicit `PI_BIN` overrides remain supported.
- Updated the bundled Pi dependency to `0.84.4` and added launcher regression coverage for default and explicit executable resolution.

## 0.6.12

### One-round compaction: live AI text

- The `pi-one-round-compaction` panel now streams the real model text: the plugin's per-lane `delta` frames are appended verbatim (bounded to a 20k-character tail per lane, reset per run) and the live panel shows a three-line tail window under each lane status line, clipped with a `…` marker. Plain text while streaming — no partial-Markdown re-parsing.
- Lane text is tab-owned and cleared with the progress frame on completion, failure, process exit, or stale status.

### Stability

- Fixed the sudden `MaxListenersExceededWarning` from the terminal renderer: every scrollbox registers one long-lived `selection` listener on the shared renderer, and a conversation with 11+ expandable outputs/diffs crossed node's default 10-listener warning threshold. The renderer's listener limit is now raised at bootstrap.

## 0.6.11

### Reasoning rendering

- Streaming reasoning is now shown as plain text and rendered as Markdown only when the reasoning block actually finishes, so partially streamed fences and emphasis no longer re-parse and flicker while the model is still thinking.

### bun 1.4.0 compatibility

- bun 1.4 no longer applies the top-level `bunfig.toml` preload to `bun test`; the Solid JSX transform and the `solid-js` client-build redirect moved to a `[test] preload` entry plus an explicit `solid-js` alias preload, restoring the reactive client runtime (the SSR build executes effects eagerly and produced stray empty text nodes in `<box>` elements).
- The bun development pin moved to 1.4.0; the full test suite runs green under it.
- The diff-header action row reserves one cell so the scroll/collapse actions stay fully visible next to a long clamped path.

### pi-one-round-compaction integration

- Live two-lane progress from the `pi-one-round-compaction` extension (intent/implementation + execution/evidence, characters, state, elapsed) is shown in the compaction panel while it runs.
- The compacted-context card now reads the extension's `details` payload and shows its shape: parallel lanes and wall time, complete turns kept, whole-turn vs split-turn boundary, plus file/git and intent-workflow state in the completion data.

## 0.6.10

### Compaction card placement

- The compacted-context card now renders in the transcript flow as a regular message row, where the compaction notice is, instead of being pinned below the whole conversation. It stays with the scroll history when new messages arrive instead of disappearing.

## 0.6.9

### Forking and compaction

- Fix forking from a message opening a completely unrelated conversation: the pivot menu and row fork button now resolve the recipient session entry against the newest matching file entries at click time, and the provisional Pi process never inherits a stale `--continue`/`--resume` session when a session file is forced.
- Show a compacted-context card after compaction with the size change (e.g. `152K → ~32K`), the reason, how long the compaction took, and an expandable Markdown summary of what Pi kept; the card collapses its details until clicked.

### Timing metrics

- The Timing tool number is now the median of (turn time ÷ tool calls in that turn), so it reflects how much of a turn each tool round-trip actually costs instead of reporting the raw duration of the tool process.
- Turn time spans prompt processing through generation (TTFT included once, never added on top), and tool counts are kept even when individual per-call timings are incomplete.
- The model picker now shows the same Turn/Tool medians for every model that has run requests in this session.

## 0.6.8

### Statistics and dialogs

- The Timing section now shows two numbers for the selected model: median turn time and median tool-call time, hidden until that model has actually produced a request so switching models never shows the previous model's numbers.
- The Ctrl+P model picker moves one row from the highlighted model on arrow keys instead of jumping to the first or last entry, and Enter selects the highlighted model from the search box.
- Streaming thinking is pushed to the Markdown renderer at most every 100 ms and never while collapsed or hidden, removing the lag and flicker from long thinking blocks.

### README and screenshots

- Rewrote the README around what users need: how it looks, what it is, how it differs from Pi's TUI, install, and first steps, without capture-tooling details.
- Regenerated the native screenshot matrix at 140x44 cells (1400x1028) using the system monospace Konsole uses, so captures show a larger terminal without huge text.
- The native capture harness retries each state once on transient X11 startup races and cleans up per-state sockets.

## 0.6.7

### Request timing and native harness reliability

- Add a separate Timing sidebar section for settled request duration, model-to-first-tool latency, individual tool durations, and unioned wall time for parallel tools.
- Show bounded session-local medians for the active provider/model without changing the existing model-performance metrics.
- Harden native Kitty/X11 screenshot captures with exact empty-prompt validation, passive pane input isolation, safe focus handling, final recapture, and UID-scoped cleanup.

## 0.6.6

### Terminal layout and production screenshots

- Align tab controls consistently in the one-row tab strip and keep the layout stable at narrow widths.
- Fix wrapped diff layout so long lines remain readable without disrupting controls.
- Add a native production screenshot matrix covering the supported terminal views.

### Validation

- Direct Bun 1.4.0 browser-conditioned suite: 401 passed, 1 skipped, 0 failed.
- Typecheck, native screenshot generation, diagnostics, and `git diff --check` passed.

## 0.6.5

### Model performance history

- Persist bounded per-model TTFT and output-rate samples for 31 days with atomic replacement; model selectors show historical medians only when valid history exists.
- Attribute completed metrics to the provider/model reported at assistant message start, with a response-model fallback when the request model is unavailable.

### Structured diffs and terminal layout

- Normalize structured and nested readSeek results into the existing live, initial-history, and restored diff view while preserving legacy unified patches.
- Bound unusually large diff payloads with an explicit truncation marker and keep long diff paths from colliding with their controls.
- Keep the two-row tab strip's fork and new-session controls visible under constrained widths, and regenerate production previews with terminal-like font metrics.

### Validation

- Direct Bun 1.4.0 browser-conditioned suite: 399 passed, 1 skipped; typecheck, screenshot generation, and diff checks passed.

### Tabs and Fork

- `+` now opens a blank session reliably (strips inherited `--continue`/`--session` without touching fork session handling) and preserves `--` delimiter semantics.
- Fork picker now lists all forkable user messages and allows selecting any entry; keyboard and mouse selection work for any row, not just the first.
- Tab strip is height 2 with centered labels/icons, padded, and with active/inactive background differentiation.
- Fixed tab forking to use a provisional runtime so the original tab keeps its subagents alive and the new tab hydrates correctly.
- Fixed black chat on tab switch with per-tab inspector state, scroll and draft isolation, and correct active-tab activation.

### Validation

- Typecheck clean; full suite: 386 passed, 1 skipped; focused fork/tab tests passing.

## 0.6.3

### Truthful compaction telemetry

- Added an ephemeral, strictly validated compaction observer that reports factual lifecycle metadata without replacing Pi's native compaction.
- The active tab now shows truthful compaction activity, context size, summarized-message counts, and retained context-message counts when Pi provides them.
- Late or out-of-order telemetry cannot contaminate a newer compaction attempt, and telemetry remains isolated from extension UI queues.

### Transcript-first expanded output

- Expanded tool output and diffs keep ordinary wheel scrolling with the transcript.
- Explicit controls enter output/diff scroll mode, release it back to chat scrolling, and keep collapse beside the active scroll control.
- Added regression coverage for narrow layouts, tab-safe scroll restoration, tool-call correlation, repeated prompts, and mixed-ID results.

### Validation

- Typecheck clean; browser-conditioned suite: 380 passed, 1 skipped, 0 failures.
- Production compaction and delayed-status isolation smokes passed.
- Final implementation review passed with no confirmed findings.

## 0.6.2

### Responsive under sustained output

- Assistant `message_update` events are applied unchanged and in FIFO order within bounded 33 ms presentation batches, with synchronous flushes at lifecycle boundaries and shutdown.
- Cumulative Bash snapshots retain their 250 ms coalescing path, while final states and lifecycle events remain immediate.
- Transcript rendering now has a conversation-only revision domain, so statistics, subagent polling, badges, and tab-local UI no longer recompute unrelated message rows.
- Tool duration text refreshes once per second while the activity spinner remains smooth.

### Reliable tabs and forks

- Forks are prepared and hydrated on a provisional Pi runtime before activation. The source conversation keeps streaming, and failed or cancelled forks stop only the provisional process.
- Promoted fork runtimes receive future live updates, provisional runtimes are owned during shutdown, and delayed history responses cannot overwrite newer transcript events.
- Background history hydration, tab-local inspector state, post-layout transcript scrolling, fork-picker mouse/keyboard selection, and the stronger two-row tab strip have regression coverage.

### Validation

- Typecheck clean; full browser-conditioned suite: 366 passed, 1 platform-specific skip, 0 failures.
- Production TUI replay with 180 historical messages and 250 updates/second reduced input latency from 5.7 seconds on v0.6.1 to 12–28 ms.
- Multi-process smokes verified source-stream continuity, populated fork activation, post-fork live updates, cancellation behavior, inspector restoration, and provisional-process cleanup.

## 0.6.1

0.6.0 moved conversations into independent runtimes, but several UI reads still depended on plain mutable fields and some tab controls bypassed the full activation path. The result was visible: Ctrl+P could claim the initial tab was still starting forever, model/thinking/context values went stale, and diff expansion changed state without repainting. This release fixes those ownership and reactivity paths.

### Tabs use one activation path

- The boot runtime now marks itself ready only after state and conversation history have loaded. Ctrl+P opens normally after that point.
- Clicking a tab, creating one with `+`, closing the active tab, and Ctrl+Tab cycling all run the same activation work: restore the target draft, reset its message window, refresh its state and statistics, select its extension queue, and repaint the sidebar.
- Boot callbacks stay attached to the boot runtime even if another tab becomes active during a slow startup.
- Application shutdown flushes and stops every tab runtime, not only the active process.

### Sidebar state follows the active Pi process

- Session, model, thinking level, context tokens/percentage, subagent runs, and request performance now subscribe to the per-tab revision signal.
- Background events update their owning runtime without repainting the active tab. Switching tabs immediately shows the stored values for the selected process and refreshes them.
- State refreshes are single-flight per runtime. A delayed response can no longer write one tab's model, thinking level, or context statistics into a tab selected while that RPC was in flight.
- The sidebar reports the last successful model request as `TTFT 1.8s · 42 tok/s`. TTFT measures request start to the first text or thinking delta; generation speed uses reported output tokens over the remaining generation time. Missing or invalid timing is omitted.

### Tool and subagent controls repaint correctly

- Diff, tool-output, and thinking expanders react on the first click.
- Expansion is offered only when it reveals content that the collapsed preview did not already show.
- Subagent tool cards show agent, model, mode, result, elapsed time, and a separate task-gist line without duplicated duration or raw workflow JSON.

### Extension dialogs stay with their tab

- Extension UI requests use a FIFO queue per runtime. Background requests add a badge; activating that tab reveals its next request.
- Interactive dialogs remember the runtime that opened them and send the response through that runtime's Pi client, even after other tabs have produced events.
- Switching away hides the dialog without dropping it. Switching back resumes the queued request. Closing a tab removes its queue.

### CI and documentation

- The launcher fixture now compares canonical paths, fixing the macOS `/var/...` versus `/private/var/...` CI failure, and isolates inherited `PI_BIN` values.
- README screenshots are generated by starting the production `src/index.tsx` application in tmux against a deterministic mock Pi RPC process. The committed conversation and model-picker captures use the real transcript, tool-card, dialog, prompt, footer, and sidebar components.
- Fork-entry refresh failures are logged and disable fork affordances instead of crashing the conversation.

### Validation

- Typecheck clean; 354 tests passed, 1 PowerShell-only test skipped on Linux, 0 failures.
- Focused rendering and subagent validation: 150 passed.
- Real-TUI smoke: created a second tab through `+`, completed its startup, and opened Ctrl+P in that tab without a readiness toast.
## 0.6.0

### Independent Conversation Tabs

- New tab strip above the transcript: open multiple conversations side by side, each backed by its own live Pi process that keeps streaming in the background; `+` opens a fresh session tab, `×` closes a tab (stopping only its process), Ctrl+Tab / Ctrl+Shift+Tab cycle, cap of 8 tabs with an actionable toast.
- Switching tabs rebinds the UI instantly without restarting anything; only the active tab drives status, polling, dialogs, and keyboard flows; extension prompts arriving on background tabs queue behind a badge and surface on activation.
- Prompt drafts, expansion state, and prompt history are private to each tab; switching never deletes the text you were typing.

### Fork Conversations From Any Message

- Cyan `⑂ fork` affordance on user messages, plus a fork symbol in the tab strip opening a searchable picker of fork points; forking branches before the selected message into a new active tab while the original conversation is preserved as a background tab.
- Streaming tabs ask for confirmation first; the tab cap is checked before forking so the original conversation can never be stranded.

### Reliability Fixes From Real Multi-Tab Use

- Ctrl+P and model selection now work reliably on freshly opened tabs: readiness gating, a global model cache that opens the dialog instantly, silent refresh, and single-flight fetching.
- Expand/collapse toggles (including "see diff") respond on first click again — per-tab state changes now trigger UI updates.
- App exit stops every tab's Pi process; closing a tab disposes its runtime completely.

### Subagent Tool Clarity

- Subagent launch blocks render `agent · model · mode` plus a task gist instead of raw JSON, show outcome-first terminal states (`✓ completed · took 2m 10s`, `✗ failed`), and summarize workflow child counts.
- The expand hint appears only when expanding genuinely reveals more content.
- Sidebar rows show `starting…` instead of a fabricated `0 tools` until counts exist.

### Generated Screenshots In The README

- Deterministic fixture-based screenshots (conversation, tabs, fork picker) generated via `bun run screenshots` into embedded SVGs committed under `docs/screenshots/`, displayed directly in README.md.

### Validation

- Typecheck clean; full suite green: 349 tests passed, 1 platform-specific skipped, 0 failures.
## 0.5.26

### Supervisor Dialogues Are Now Visible

- Child subagent questions arrive as custom messages that PiTTy previously dropped silently; they now render as a distinct question card showing the asking agent, the reason, and the full wrapped question text, with the reply hint separated as muted footer text.
- `subagent_supervisor` tool calls render with action-derived labels (for example `→ reply <agent>`, pending supervisor requests, supervisor status) and show the full reply message instead of a truncated JSON argument slice.
- Other extension custom messages render as muted typed notices instead of disappearing; `display: false` messages remain hidden.

### Reliable Expand/Collapse

- Clicking a collapsed tool output row or its hint now toggles expansion the same as the header row; expanded output remains click-to-select and does not collapse on click.
- Collapsed previews are bounded so the right-aligned hint never touches the output text; expand/collapse hints are styled as actions.
- Toggle handlers are unified on mouse-down.

### Prompt Paste Tokens

- Clicking a pasted-text token expands exactly that block; multiple paste blocks are supported and clicks elsewhere in the input keep normal cursor behavior instead of expanding the first block.
- Tokens gain boundary whitespace when inserted next to text, which disappears again when the block expands or is deleted.
- Wrapped-line clicks resolve through the editor's visual-to-logical line mapping, so clicks always act on the token actually under the cursor or fail closed.

### Validation

- Typecheck clean; full suite passes with 327 tests passed, 1 platform-specific test skipped, and one pre-existing environment-dependent launcher fixture failure unrelated to this release.
## 0.5.25

### UI Responsiveness Under High-Volume Tool Output

- Intermediate `tool_execution_update` events are coalesced per tool call with a 50 ms flush window, so long-running commands streaming hundreds of cumulative-output updates no longer saturate the UI thread, delay the heartbeat, or block typing and scrolling.
- Final tool results apply immediately; pending updates flush before lifecycle events, extension dialogs, and cleanup so event ordering and output content are preserved.
- Updates without a tool call id bypass coalescing; the pending map is bounded to 512 distinct tool calls and flushes before exceeding the bound.
- The footer reports truthful `ready`/`working` status at the readiness boundary instead of a stale status until the next refresh.

### Live Subagent Polling Efficiency

- Subagent refresh, activity precedence, and JSONL tail parsing are consolidated into shared helpers, removing duplicated polling logic.
- Parsed transcript records are cached by file mtime and size in a bounded LRU cache; the 750 ms poller no longer re-reads megabytes of unchanged transcripts every tick, and the inspector invalidates on file or step activity changes.
- Live transcript discovery for running children without status/session paths is preserved.

### Validation

- Full suite passes with 324 tests passed and 1 platform-specific test skipped; typecheck clean.

## 0.5.24

### Pi Runtime Alignment

- PiTTy now bundles Pi coding agent 0.84.3, including the current `opencode-go` model registry.
- Installed PiTTy launches its bundled Pi CLI on every platform while preserving explicit `PI_BIN` overrides; PiTTy upgrades therefore keep the Pi runtime aligned.

### Live Subagent Inspector

- Live running subagent transcripts now retain stable row identities, preventing inspector jumps during updates.
- Running workflow artifacts are discovered within the owning session scope with verified names, timestamps, and fail-closed ambiguity handling.

### Validation

- Full validation passes with 316 tests passed and 1 platform-specific test skipped; typecheck clean.

## 0.5.23

### Bordered Answer Tables

- Answer markdown tables now use bordered grid styling with content-width columns, padded cells, word wrapping, and selectable cells.
- Thinking markdown tables retain their existing columns styling.

### Validation

- Focused render tests and the full `npm run check` validation pass.

## 0.5.22

### Subagent Inspector Failure Transparency

- Failed subagent children now show their terminal failure reason (for example `Provider finish_reason: network_error`) prominently in the inspector instead of only a generic `workflow/failed` status.
- Workflow children resolve model, thinking level, and context window from the child metadata artifact when the workflow event omits them, using exact workflow/agent/index identity matching; ambiguous matches are ignored rather than misattributed.
- Error-only assistant transcript records render as visible error entries instead of being dropped silently.
- The synthetic `[prompt redacted]; live Prompt Audit only.` privacy marker written by pi-subagents is no longer displayed as a user message; real prompts are unaffected.

### Validation

- Added regressions for exact marker filtering, error-record rendering, and fail-closed metadata enrichment.
- Full validation passes with 308 tests passed and 1 platform-specific test skipped; typecheck clean.
## 0.5.21

### Slow Startup Resilience

- Slow Pi extension and session initialization now uses explicit session-load timeouts under a separate bounded startup deadline instead of failing at the ordinary 30-second RPC timeout.
- A qualitative startup panel reports the current phase and elapsed time without exposing extension notifications or status content.
- Periodic refreshes are single-flight, delayed refresh responses no longer mark a live Pi process disconnected, and prompt input stays disabled until conversation restoration completes.

### Automatic Compaction

- Prompt acknowledgement timers pause while an automatic compaction is active and resume with the ordinary timeout after `compaction_end`, preventing false timeout errors while compaction continues.

### Validation

- Added deterministic delayed-startup, startup UI, refresh single-flight, and automatic-compaction regressions.
- Full validation passes with 306 tests passed and 1 platform-specific test skipped; a restarted TUI smoke reached ready after a 45-second simulated Pi initialization delay.

## 0.5.20

### pi-subagents 0.50.0 Workflow Compatibility

- All children of a `workflowScript` run now appear in the tool call's subagents section instead of only one: foreground workflow children are matched by tool-call identity, and result entries are indexed by the child run id embedded in the child session file path.
- Subagent entries resolve their transcripts when pi-subagents 0.50 omits `transcriptPath` from workflow steps: the transcript path (and child run id) is derived from the child session file layout and verified to exist before display. Applies to workflow steps and mission-backed children, including custom session directories (resolved from the parent session file).
- Interrupted or partially recorded workflows no longer lose session/transcript data: result entries are matched by child run id instead of by position.
- When one child run yields several result entries (e.g. resumed runs), the lowest-indexed entry is the representative.

### Validation

- Added 10 regression tests covering child ownership, transcript derivation, pending-transcript, custom-session-dir, project-scoped, and interrupted-workflow cases; full unit suite and typecheck pass.

## 0.5.19

### Mission-Backed Workflow Visibility

- Mission-backed foreground workflow children remain visible live even when chat progress is disabled, with exact session/workflow identities and terminal/persisted reconciliation that avoids duplicate rows.
- Child session and transcript access is preserved, including stable selected-transcript behavior across updates.
- Upstream-valid `paused` and `stopped` child rows remain visible but inactive and read-only.
- Legacy `details.results` and `details.progress` foreground compatibility is preserved.

### Inspector Navigation

- `Ctrl+Arrow` cycles inspector selections without changing native word navigation in the main prompt.

### Validation

- Added regression coverage and completed a restarted production smoke test for the workflow projection and inspector behavior.

## 0.5.18

### Subagent Workflow Visibility

- Workflow-backed foreground child runs now appear immediately from live workflow traces and remain visible on completion without duplicate rows.
- Legacy foreground `results` and `progress` details remain supported.

## 0.5.17

### Codex Usage History

- Retention extended to a 31-day moving window so the sidebar shows a stable last-month average instead of dropping to zero after a Codex reset or a short gap.
- History is now written atomically (temp file + rename), so a concurrent PiTTy instance can no longer read a partial file, discard the real history, and blank the average.
- Each poll re-reads the latest on-disk history before recording, so multiple running PiTTy instances append to (rather than overwrite) each other's samples.
- The `avg %/day` line now appears as soon as any rate exists instead of being hidden until 20h of history accumulated.

## 0.5.16

### Compaction Drafts

- Prompt text submitted while context compaction is running now remains in the editor until the queued message is delivered.
- A newer draft typed while the queued message is waiting is preserved instead of being cleared after compaction.

### Subagent Activity

- Subagent last-activity timestamps and transcript refreshes now use substantive tool activity instead of streaming-only updates.

## 0.5.15

### Release Packaging

- Republished the 0.5.14 diff-wrapping fix with fresh release archives after the v0.5.14 `pitty-0.5.14.tar.gz` / `SHA256SUMS` download assets were unusable for `pitty upgrade`.

## 0.5.14

### Diff Rendering

- Long lines in expanded tool diffs now wrap onto the next row instead of being clipped at the diff window edge.

### Regression Coverage

- Added a narrow-viewport render test that a long expanded diff line continues across rows rather than overflowing.

## 0.5.13

### Prompt History vs Slash Suggestions

- Slash-command suggestions now only appear when the caret is at the end of the prompt, so ArrowUp/Down can browse prompt history when the caret is elsewhere.
- Restoring a history entry places the caret at the start (deferred past editor cursor callbacks) so further Up/Down presses keep browsing history instead of being stolen by autocomplete.
- Moving the caret back to the end of a `/command` still brings slash autocomplete back.

### Regression Coverage

- Added tests that `filterCommandChoices` respects cursor offset (hidden mid-prompt, shown at end).

## 0.5.12

### Collapsed Paste Blocks

- Large multiline or long pastes in the main prompt collapse into a compact editable token while the full content is preserved for submission.
- Paste insertion preserves the cursor/selection position and leaves the cursor after the collapsed token.
- Backspace, Delete, and modified deletion remove a collapsed token as one unit instead of leaving a partially deleted placeholder behind.
- Removed the duplicate external paste preview so the token is rendered only in the actual prompt editor and cannot overlap the prompt placeholder.

### Regression Coverage

- Added focused tests for paste thresholds, expansion, atomic deletion, and token cleanup.

## 0.5.11

### Codex Runout Projection

- Codex "runs out" ETA now uses the wall-clock multi-day/week average burn rate (idle time included) instead of preferring the last-hour spike whenever recent usage exists. A busy hour no longer collapses the projection into a false panic ETA while the true week pace would still be days away.
- The last-hour `+X%/h` delta remains on the sidebar summary line for short-horizon context, but it no longer drives the runout timestamp or the "runs out before reset" warning.

### Regression Coverage

- Added a unit test that a last-hour burst is ignored when projecting runout from the idle-inclusive average rate.

## 0.5.10

### Memory Access from Settings

- Added a "Memory" entry to Settings (`Ctrl+X`), so the memory browser is reachable without `Ctrl+M`. Several terminals (e.g. Konsole without the Kitty keyboard protocol enabled) send `Ctrl+M` as a plain Enter keystroke and can never trigger the shortcut, so it previously looked like memory browsing "did nothing" there.
- Escaping out of Memory when opened from Settings now returns to the Settings root list instead of leaving the dialog stuck open or dropping back to the main chat.
- Updated the in-app `/help` text and docs to point at Settings > Memory (or `/memory`) as the reliable fallback when `Ctrl+M` isn't distinguishable from Enter on a given terminal.

## 0.5.9

### Memory Browser

- Added a Memory browser (`/memory`, or `Ctrl+M` on terminals that report it distinctly from Enter) for the `pi-hermes-memory` extension: search across global Memory/User/Failures notes and the current project's memory, and remove individual entries with a confirmation step.
- Reads and edits the extension's own Markdown files directly (no RPC support exists for this), and refuses to delete an entry if the underlying file changed since it was loaded, to avoid clobbering a concurrent writer.
- Added `pi-hermes-memory` to optional-integration detection so the browser can point you at installing it when it's missing.

### Compaction Reliability

- Messages sent while Pi is compacting no longer hang waiting on a request that the agent won't answer until compaction ends. PiTTy now tracks `isCompacting` from `compaction_start`/`compaction_end` events, queues any message typed during that window locally, and flushes it automatically once compaction finishes.
- `/compact` now warns instead of starting a second overlapping compaction if one is already running.
- The RPC client no longer misroutes a response that arrives after its own client-side timeout already fired; it's now logged and dropped instead of being resolved against a stale (or reused) request id.

### Codex Usage Tracking

- Fixed the last-hour usage delta being computed from a stale sample (e.g. after PiTTy was closed for a long time), which could report a misleading burn rate. The delta is now left unset unless a sample from within the last hour is actually available.

### Regression Coverage

- Added unit tests for memory parsing/removal, the compaction queuing state machine, RPC late-response handling, and the Codex usage anchor fix.

## 0.5.8

### Codex Usage Tracking

- The sidebar's Codex rate-limit rows now show remaining percentage alongside used percentage, e.g. `5h: 32% used (68% left, +4.1%/h)`.
- Added a persisted local history of Codex usage samples (`~/.local/state/pitty/codex-usage-history.json`, or under `$XDG_STATE_HOME`) so consumption speed and reset behavior can be tracked across restarts.
- Added a last-hour consumption delta, a multi-day average burn rate (once at least ~20h of history is retained), and a projected runout time computed from the current pace.
- The reset/runout row turns a warning color when the projected runout would land before the window's own reset, so you can see at a glance whether you're on pace to exhaust a window early.
- Window resets are never counted as "negative consumption": a drop in used percentage (or a new reset timestamp) marks a fresh epoch instead of skewing the rate calculation.

### Compaction Timeout Fix

- `/compact` no longer surfaces a scary "Timed out waiting for Pi response to compact." error on sessions where compaction legitimately takes longer than the 10-minute client-side timeout. Pi streams `compaction_start`/`compaction_end` events independently of the request/response pair, so a client-side ack timeout is now treated as a benign, still-running compaction rather than a failure.

### Regression Coverage

- Added unit tests for Codex usage history persistence, reset-epoch-aware rate/delta/runout calculations, and formatting.

## 0.5.7

### Subagent Sidebar & Ordering

- The subagent list is now ordered by launch time, newest run on top, instead of grouping active runs first.
- Inactive/finished subagents no longer show a live "time since activity" timer; the row just shows the state icon and label once the subagent stops.
- Subagent header drops turn count; icon + state label now compact into one line, freeing space for tool/path context.
- The subagent inspector header and model/context/thinking line were compacted into single icon-prefixed rows (`⏱`, `⏳`, `▤`, `◆`) so detail panes fit more information per line.

### Todo Detail Dialog

- Clicking a todo in the sidebar now opens a detail dialog (Esc to close) instead of only showing a clipped one-line summary.
- Each todo row is now a single line with a status icon (🟢 active · 🟡 pending · 🔴 blocked · ✔ done) instead of a title line plus a separate status word line.
- Header now summarizes counts: "N pending · N active · N done".

### Notifications Panel

- Added tone icons (❌ error · ⚠️ warning · ✅ success · 🔔 info) to notification rows for faster scanning.

### Prompt and Pending Input Fixes

- Shift+Enter now reliably inserts a newline (instead of submitting) on terminals that report it as a bare linefeed without the Kitty keyboard protocol.
- The pending input panel keeps a fixed height and clips long queued/steering/follow-up lines to one row each, instead of letting them wrap and push the layout around.
- Conversation compaction now uses a 10-minute request timeout instead of the default 30 seconds, since summarizing large sessions can legitimately take that long.

### Regression Coverage

- Updated sidebar and inspector rendering tests to match the new ordering, icon format, and removed activity timer phrasing.

## 0.5.6

### Subagent Ownership for Parallel Spawns

- Subagent lists now render under the tool call that actually spawned them, not an earlier unrelated subagent tool call. A two-pass owner algorithm assigns runs by explicit `runId`/`toolCallId` first, then falls back to a global nearest-match within a 30-second window, 1:1, so a later parallel spawn no longer attaches its children to an earlier subagent call.
- Runs outside the window or with no unambiguous closest call stay hidden instead of attaching to the wrong tool call.

### Thinking Effort Filtering by Model Capability

- The Ctrl+X thinking effort selector now shows only the levels the current model supports, using the model's `thinkingLevelMap`. `null` entries hide unsupported levels, and `xhigh`/`max` require explicit opt-in.
- A model exposing only `high` and `max` (e.g. GLM) no longer shows `minimal` and `low`.

### Model Selector Full-Height List

- The Ctrl+P model selector list now fills the available modal height and keeps the scroll indicator visible when options overflow, instead of using a fixed half-height with no continuation indication.

### Prompt Shift+Enter and Auto-Expand

- Shift+Enter inserts a newline in the prompt and the prompt auto-expands to the text height within its min/max bounds. The key bindings and auto-grow configuration were already in place; this release documents and validates the behavior.

### Regression Coverage

- Added tests for nearest-match ownership (parallel spawn, outside-window drop, non-subagent tool call), and for `visibleThinkingLevels` across reasoning-disabled, mapless, holey, and empty-map cases.

## 0.5.5

### Mouse Selection for Model Selector

- OpenTUI Select has no built-in mouse handling. Clicking a model row now maps the pointer Y coordinate (including scrollOffset for scrolled lists) to the visible option index and selects it immediately, matching the same pattern as the thinking-level and settings selectors.
- The panel overlay no longer steals keyboard focus back to the list when you click the search box. The focus-fix handler now stops propagation so both the search and select retain correct cursor placement.

### Persistent Working Indicator

- The Working indicator now stays visible for the entire agent turn, including while the model is streaming thinking content or calling tools. Previously its visibility was gated on the last conversation item not being a "streaming" assistant or tool — so it vanished exactly when users expect to see it.
- Internally the production simplification is `showWorkingIndicator = streaming`; the old heuristic with three conditions and explicit streaming-item exclusions is removed.

### Regression Coverage

- Added a mouse-click test that renders the model selector, finds the target row in the character frame, clicks its coordinate, and verifies `onSelect` fires with the correct model.

## 0.5.4

### Notification History and Investigation

- Retained every PiTTy toast, including RPC extension `notify` messages, in bounded session-only history while preserving complete Markdown text after transient popups expire.
- Added unread/read tracking with unread-first and newest-first ordering within each group.
- Added a compact notification section below Todos, with proportional Subagents > Todos > Notifications allocation, panel floors, and safe hiding on short terminals.
- Added semantic lifecycle-tone colors and a scrollable Markdown detail modal; opening a notification marks it read without persisting it.

### Subagent Visibility and Rendering

- Main chat now renders each logical subagent once; later updates replace the existing entry instead of displaying duplicates.
- Foreground and asynchronous representations of the same subagent are merged while distinct parallel child indexes remain separate.
- Preserved the subagent Markdown finalization, live viewport-culling, lifecycle-state border, and OpenCode-style navigation fixes.

### Context Tools and Interrupt Recovery

- Forwarded abort signals to the context-mode MCP bridge and added cancellation, child termination, and automatic respawn recovery.
- Added a bounded 50-second timeout for `ctx_search` while keeping `ctx_execute` unbounded.
- Added single-flight Ctrl-C abort handling and force-close escalation when an abort remains pending.

### Regression Coverage

- Added coverage for notification retention and eviction, ordering, panel floors, clickable rows, full Markdown details, one-owner subagent rendering, parallel-child identity, bridge recovery, and interrupt decisions.

## 0.5.3

### Rendering Stability

- Fixed Markdown content above a live response intermittently blinking or disappearing in long conversations.
- Disabled viewport culling only for the live main conversation, avoiding stale geometry while streaming messages change height.
- Finalized completed Markdown after its first rendered frame while preserving immediate streaming text fallback.

### Subagent Navigation

- Added OpenCode-style Ctrl+Down inspection and arrow-key navigation inside the subagent inspector.
- Added Ctrl+Left/Right cycling and Ctrl+Up return-to-chat aliases.
- Updated footer, sidebar, and inspector hints to show only relevant controls for the available targets.

### Testing

- Added regression coverage for Markdown finalization, navigation shortcuts, and target-count hints.

## 0.5.2

### Performance Optimizations

**Viewport Culling Enabled Across All Scrollboxes**

- Enabled `viewportCulling={true}` on all scrollbox components, reducing render overhead for long conversations
- Affected components: main chat view, message tool outputs, todo panel, command suggestions, MCP settings, sidebar, subagent inspector, pending input panel
- OpenTUI's viewport culling now skips rendering offscreen children while maintaining layout calculations
- Verified compatibility with `scrollChildIntoView`, `stickyScroll`, and text selection for visible items

**Streaming and Conversation Model Improvements**

- Fixed working indicator gap: the "Working..." indicator now correctly shows when transitioning from assistant text output to tool calls
  - Previously, the indicator would disappear between message completion and tool execution start
  - Now checks `last.status === "streaming"` instead of checking for text content presence
- Fixed tool timeout display: timeouts are now correctly displayed in seconds instead of milliseconds
  - Tool arguments with `timeout: 30` (30 seconds) now display as "timeout 30s" instead of "timeout 30ms"
  - Added automatic conversion from seconds to milliseconds for values < 1000

### UX Improvements

**Command Execution Fix**

- Pressing Enter on a complete command (e.g., "/help ") now executes it immediately instead of just selecting it from the suggestion list
- Previously required pressing Enter twice: once to select, once to execute
- Now detects complete commands (starting with "/" and containing a space) and executes them directly

**OpenCode-Style Keyboard Shortcuts**

- Added Ctrl+Left/Right shortcuts for cycling through subagents (in addition to existing F6/Shift+F6)
  - Ctrl+Right: cycle to next subagent
  - Ctrl+Left: cycle to previous subagent
- Provides more intuitive keyboard navigation for managing multiple subagents

### Testing

- All 187 tests passing (2 pre-existing installer test failures unrelated to these changes)
- Test suite requires `--conditions=browser` flag for correct SolidJS browser build (already configured in package.json scripts)

## 0.5.1

- Check for new stable releases hourly instead of daily, so recently published upgrades are discovered sooner.

## 0.5.0

- Added process-local drafts, Alt+Enter follow-up batching, and truthful queued subagent steering guidance.
- Restored historical subagent views and made the conversation/sidebar layout more compact and inspectable.
- Added the Settings hub for Pi-authoritative model, thinking, and session controls.
- Added ten persistent PiTTy themes with contrast checks and complete token editing.
- Added optional, safe MCP configuration management with explicit project/global scopes, previewed atomic writes, same-session restart, and a Global-default compact configured-server list.

## 0.4.3

- Fixed startup update notifications after upgrading PiTTy by scoping successful update-check caches to the local version.

## 0.4.2

- Thanks to @herm1t0 for the Windows support intent in PRs #3 and #4; added safer installation PATH management and launcher/runtime fixes.

## 0.4.1

- Added the asymmetric bracket-Pi logo and refreshed logo assets with rebuilt documentation.
- Authoritative deleted todo snapshots no longer leave tombstones in the todo view.
- Bounded slash-command suggestions stay above the prompt and keep the keyboard-selected row visible.
- Short queued/sent input states retain enough height to avoid unnecessary scrolling and highlighted-text overlap.
- Grouped active subagents first, preserving stable launch/index order within groups; activity timestamps are display-only.

## 0.4.0

- Added update checks and staged, rollback-safe upgrades, plus safer cross-platform installers and CI coverage.
- Added prompt controls and history, stable streaming/renderables, searchable session browsing and switching, and subagent metadata, activity, and ordering improvements.

## 0.3.3

- Added a non-blocking empty dashboard with terminal-safe branding and recent sessions.
- Added searchable `/sessions` and `/resume` flows plus the `pitty-resume` launcher.
- Added session switching through Pi RPC, foreground subagent visibility, resumed-child deduplication, and constrained-terminal interaction fixes.

## 0.3.1

- Added searchable model selection with visible draft preservation and keyboard list navigation.
- Made Ctrl+O toggle tool and thinking detail together, fixed thinking-only alignment, and restored prompt focus after chat clicks.
- Added local `/login` guidance for the unsupported RPC command.
- Stabilized optional-integration tests and require release validation before publishing archives.

## 0.3.0

- Renamed the project to PiTTy and added a portable `pitty` launcher.
- Added graceful optional-integration detection for `pi-subagents` and `@juicesharp/rpiv-todo`.
- Missing integrations now produce one informational notification and their panels remain hidden instead of showing empty plugin-specific UI.
- Disabled subagent artifact polling when the subagent package is absent.
- Added interactive/noninteractive Linux, macOS, WSL, and Windows installers with optional package prompts and readable failure diagnostics.
- Added uninstallers, checksum-aware release packaging, cross-platform CI, issue templates, contributing/security docs, and MIT licensing.
- Added OpenSpec project context and capability specifications.

## 0.2.5

- Added stable parallel-subagent selection, separate child entries, active/finished selector, and file-backed child steering.
- Hid the main chat editor while inspecting a subagent and made completed children read-only.

Earlier pre-release history is preserved in repository tags and release notes.
