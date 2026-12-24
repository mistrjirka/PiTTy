# Show model and recent activity when resuming

Users running two conversations in a project cannot identify them reliably by the title generated at startup. Show the last assistant model separately from a later model selection, local activity time, session ID and a short text preview. Search these fields in the existing picker. Preserve explicit session selection, the current session exclusion, confirmation and the behavior of -c.

Bound preview reads on large JSONL files. A metadata preview must never modify a transcript, invoke an AI service or display tool output. Omit counts when only a sample was read. Exercise concurrent appends, identical titles, switched models and keyboard selection.

## Repeat opens

On large sessions, avoid reading gigabytes of saved tool state on every switch. Cache only the byte locations and file generation. Verify the checksum, file identity, size, change times, boundary quotes and reconstructed records before trusting the index. On a miss use normal loading. Check ordered entry identities and lazy state ranges against full reads, including after appends, replacement and cache corruption.
