# Fix BTW compatibility with provider hooks

## Problem

OpenAI side questions are rejected whenever an installed extension registers a provider request or header hook. This includes request observers and hooks that apply only to another provider. The local recovery observer and Cursor integration therefore prevent `/btw` from reaching OpenAI.

## Change

The managed Pi fork accepts explicit observer or provider-scope metadata on these two hook registrations. Side-question preparation excludes observers and transforms scoped to other selected providers from its incompatibility check. Unknown hooks and matching request transforms remain incompatible. Side questions do not rerun hooks, alter main-session counters, or execute tools.

Ship the extension loader along with the changed runtime modules so metadata survives installed RPC loading. Preserve the existing recovery and Cursor behavior through narrowly validated compatibility annotations.

## Validation

Reproduce the original error with the previous bundled runtime and the actual BTW extension. Verify questions before the first normal turn, during a main response, and during compaction. Check separate cancellation, unchanged history and recovery counters, and continued rejection of matching or undeclared transforms. Validate the rebuilt managed runtime rather than source tests alone.
