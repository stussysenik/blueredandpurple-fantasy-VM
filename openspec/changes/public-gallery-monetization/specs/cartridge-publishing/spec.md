## ADDED Requirements

### Requirement: Publish cartridge from Studio
The system SHALL allow users to publish the currently loaded cartridge to the public gallery with one action.

#### Scenario: User publishes a cartridge
- **WHEN** the user clicks "Publish to Gallery" in Studio
- **THEN** the system prompts for title, description, and tags, then saves the cartridge publicly

#### Scenario: Publish requires metadata
- **WHEN** the user attempts to publish without a title
- **THEN** the system validates and shows "Title is required"

### Requirement: Auto-generated thumbnail
The system SHALL capture the current framebuffer state as the cartridge thumbnail at publish time.

#### Scenario: Publishing captures thumbnail
- **WHEN** a cartridge is published
- **THEN** the system renders the current canvas to a data URL and stores it as the thumbnail

### Requirement: Cartridge storage
The system SHALL persist published cartridges as JSON files accessible by ID without a database.

#### Scenario: Cartridge saved
- **WHEN** a cartridge is published
- **THEN** the system writes a JSON file containing the cartridge source, metadata, and thumbnail to the public cartridges directory

### Requirement: Cartridge index
The system SHALL maintain a JSON index of all published cartridges for gallery listing.

#### Scenario: Gallery fetches index
- **WHEN** the gallery loads
- **THEN** the system reads the cartridge index and renders all entries

#### Scenario: New cartridge added
- **WHEN** a cartridge is published
- **THEN** the index is updated with the new entry
