## ADDED Requirements

### Requirement: Shareable play link generation
The system SHALL generate a unique short link for each published cartridge in the format `/p/<id>`.

#### Scenario: Cartridge is published
- **WHEN** a user publishes a cartridge
- **THEN** the system generates a unique ID and returns the play link `/p/<id>`

### Requirement: Play link loads cartridge
The system SHALL resolve a play link to its cartridge source and boot it in the kernel automatically.

#### Scenario: User visits a play link
- **WHEN** a user navigates to `/p/<id>`
- **THEN** the system fetches the cartridge source by ID, loads it into the kernel, and starts playback

#### Scenario: Play link is invalid
- **WHEN** a user navigates to `/p/<nonexistent-id>`
- **THEN** the system displays a "Cartridge not found" error with a link to the gallery

### Requirement: Social preview metadata
The system SHALL render Open Graph meta tags on play link pages so social platforms show a rich preview (title, description, thumbnail image).

#### Scenario: Play link shared on Twitter
- **WHEN** a play link is shared on a social platform
- **THEN** the platform displays a card with the cartridge title, description, and thumbnail

### Requirement: Copy play link
The system SHALL provide a one-click "Copy link" button on cartridge detail views and after publishing.

#### Scenario: User clicks copy link
- **WHEN** the user clicks "Copy play link"
- **THEN** the full play URL is copied to clipboard and a toast confirms "Link copied"
