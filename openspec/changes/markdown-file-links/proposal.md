## Why

Named Markdown links to paths appear in the transcript but cannot be opened, leaving the user without the actual location.

## What changes

Resolve local paths and local file URLs against the project working directory. On desktop hosts open directories and reveal files in their parent directory; never execute linked files. On SSH and headless hosts copy the resolved destination and report the full location. Ctrl-click copies either a web or file link. Failed opens report the destination and request clipboard copy. Preserve the existing wrapped-link hit testing and drag/selection behavior.
