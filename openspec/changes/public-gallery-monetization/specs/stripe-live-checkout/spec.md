## ADDED Requirements

### Requirement: Live Stripe checkout for cartridge purchase
The system SHALL create a real Stripe checkout session when a user buys a cartridge, redirecting to Stripe for payment.

#### Scenario: User buys a cartridge
- **WHEN** the user clicks "Buy" on a paid cartridge
- **THEN** the system calls the Stripe checkout API and redirects to the Stripe-hosted payment page

#### Scenario: Stripe key not configured
- **WHEN** no Stripe secret key is configured
- **THEN** the system falls back to demo mode with a visible "Demo" badge

### Requirement: Creator Pass subscription
The system SHALL offer a $9/month Creator Pass subscription via Stripe checkout.

#### Scenario: User subscribes to Creator Pass
- **WHEN** the user clicks "Get Creator Pass"
- **THEN** the system creates a Stripe checkout session for the subscription and redirects

### Requirement: Checkout success handling
The system SHALL detect successful checkout via URL parameters and grant access to purchased content.

#### Scenario: Successful cartridge purchase
- **WHEN** the user returns with `?checkout=success`
- **THEN** the system marks the cartridge as purchased in localStorage and enables download/play

#### Scenario: Successful Creator Pass purchase
- **WHEN** the user returns with `?checkout=success&plan=pro`
- **THEN** the system sets the pro badge and unlocks unlimited AI generation

### Requirement: Pro status indicator
The system SHALL display the current user's pro status in the header badge.

#### Scenario: Free user
- **WHEN** the user has not purchased Creator Pass
- **THEN** the header shows "COMMUNITY" badge

#### Scenario: Pro user
- **WHEN** the user has an active Creator Pass
- **THEN** the header shows "CREATOR" badge
