## ADDED Requirements

### Requirement: Actionable Markdown destinations

The UI SHALL resolve explicit Markdown web links and local file paths, and SHALL report the actual destination rather than silently failing on supported links.

#### Scenario: Local folder or file

- **WHEN** a user clicks a local folder or file link
- **THEN** PiTTy opens the directory or reveals the file in its containing directory
- **AND** PiTTy reports the resolved absolute path

#### Scenario: Remote or unavailable desktop

- **WHEN** a user clicks a link over SSH, in a headless session, or when the desktop opener fails
- **THEN** PiTTy requests clipboard copy and reports the full destination in notifications
- **AND** SSH file paths identify the remote hostname

#### Scenario: Copy and selection

- **WHEN** the user Ctrl-clicks a supported link
- **THEN** PiTTy copies the full resolved destination without launching an opener
- **AND** drag and Shift/Alt selection do not activate links

#### Scenario: Unsafe or unsupported scheme

- **WHEN** a link targets an unsupported URI scheme, a network file share, or contains control characters
- **THEN** PiTTy SHALL NOT invoke an opener for it
