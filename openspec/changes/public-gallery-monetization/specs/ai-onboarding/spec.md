## ADDED Requirements

### Requirement: Create tab as default landing
The system SHALL show the Create tab as the primary entry point for new users, emphasizing the AI prompt flow.

#### Scenario: New user visits
- **WHEN** a user lands on BitWeaver without a stored preference
- **THEN** the Create tab is active with the prompt input focused

### Requirement: AI generation flow
The system SHALL generate a playable cartridge from a plain-language prompt within 60 seconds.

#### Scenario: User enters a prompt and clicks generate
- **WHEN** the user types "a quiet fishing game" and clicks "Generate"
- **THEN** the system calls the generation API, compiles the result, loads it into the kernel, and starts playback

#### Scenario: Generation fails
- **WHEN** the API call fails or returns invalid Fennel
- **THEN** the system falls back to a procedural template and shows a toast "Using offline template"

### Requirement: Instant playtest after generation
The system SHALL automatically run a generated cartridge so the user sees immediate results.

#### Scenario: Cartridge generated successfully
- **WHEN** the generation API returns valid Fennel source
- **THEN** the system compiles it, loads it into the kernel, and starts the frame loop without user action

### Requirement: Generate → Publish flow
The system SHALL allow users to publish a generated cartridge directly from the Create tab.

#### Scenario: User publishes after generation
- **WHEN** a cartridge has been generated and the user clicks "Publish"
- **THEN** the system prompts for title/tags and publishes to the gallery with a play link

### Requirement: Local template fallback
The system SHALL offer offline-capable procedural templates that work without API access.

#### Scenario: User clicks "Use a local template"
- **WHEN** the user selects a genre shape and clicks "Use a local template"
- **THEN** the system generates a cartridge procedurally and starts playback immediately
