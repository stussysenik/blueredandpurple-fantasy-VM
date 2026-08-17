## Why

BitWeaver has a complete kernel and AI generation but no distribution engine. The PNG cartridge steganography is a viral mechanic buried in a "Publish" tab. Without a public gallery and shareable play links, there's no way for users to discover, play, or share cartridges — meaning no organic growth and no revenue. This change turns BitWeaver from a tool into a product people find, use, and pay for.

## What Changes

- **Public Gallery**: A discoverable page showing all published cartridges with play counts, ratings, and "Made with BitWeaver" attribution. Replaces the empty "Library" tab.
- **Play Links**: Shareable URLs (`bitweaver.dev/p/<id>`) that load and run any cartridge instantly — no account, no install. The viral loop.
- **Real Stripe Monetization**: Wire up live checkout for cartridge purchases ($2.99–$9.99) and a Creator Pass ($9/mo for unlimited AI generation). Replace demo mode with real Stripe keys.
- **AI-First Onboarding**: The "Create" tab becomes the default landing experience — prompt → generate → play in under 60 seconds. No code editor visible until asked for.
- **Cartridge Publishing Flow**: One-click publish from Studio to the Gallery, with auto-generated thumbnail and metadata.

## Capabilities

### New Capabilities
- `public-gallery`: Browse, search, and play community cartridges. Sort by trending/new/top. Each cartridge has a detail page with play link.
- `play-links`: Short-load URLs that decode a cartridge ID, fetch the source, and boot it in the kernel. Open Graph meta for rich social previews.
- `cartridge-publishing`: Save a cartridge to the public gallery with title, description, tags, and thumbnail. Generates the play link.
- `stripe-live-checkout`: Real Stripe checkout sessions for cartridge purchases and Creator Pass subscription. Webhook handling for fulfillment.
- `ai-onboarding`: Streamlined "Create" flow — prompt input → AI generation → instant playtest → publish or iterate.

### Modified Capabilities
- None — all new capabilities on top of existing kernel.

## Impact

- **Affected code**: `src/ui/main.ts` (routing, gallery view), `src/ui/marketplace.ts` (real checkout), new `src/ui/gallery.ts`, `api/` (publish endpoint, webhook), `index.html` (gallery UI)
- **New dependencies**: None (Stripe already in package.json)
- **APIs**: New `api/publish-cartridge.ts`, new `api/webhook.ts`, modified `api/create-checkout-session.ts` (live mode)
- **Storage**: Cartridge metadata stored as JSON files (no DB needed for weekend scale) or Vercel KV
- **Revenue**: Cartridge sales (70/30 split) + Creator Pass subscription ($9/mo)
