## ADDED Requirements

### Requirement: Gallery displays published cartridges
The system SHALL render a public gallery page showing all published cartridges as cards with thumbnail, title, author, play count, and rating.

#### Scenario: Gallery loads with published cartridges
- **WHEN** the user navigates to the Library tab
- **THEN** the system fetches the cartridge index and renders a grid of cartridge cards

#### Scenario: Gallery is empty
- **WHEN** no cartridges have been published
- **THEN** the system displays an empty state with "Be the first to publish" prompt

### Requirement: Cartridge detail view
The system SHALL display a dedicated view for each cartridge showing its full metadata, a playable embed, and a "Made with BitWeaver" attribution footer.

#### Scenario: User clicks a gallery card
- **WHEN** the user clicks on a cartridge card in the gallery
- **THEN** the system navigates to the cartridge detail page and auto-starts playback

### Requirement: Gallery sorting and filtering
The system SHALL allow sorting cartridges by trending (play count), newest, and top-rated. Filtering by tag SHALL be supported.

#### Scenario: Sort by trending
- **WHEN** the user selects "Trending" sort
- **THEN** cartridges are ordered by play count descending

#### Scenario: Filter by tag
- **WHEN** the user clicks a tag filter
- **THEN** only cartridges matching that tag are displayed

### Requirement: Play count tracking
The system SHALL increment a play count each time a cartridge is loaded for playback.

#### Scenario: Cartridge played from gallery
- **WHEN** a cartridge starts playing from the gallery detail view
- **THEN** the system records a play event and the count increments by 1
