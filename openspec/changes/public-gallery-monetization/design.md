## Context

BitWeaver's kernel and UI shell exist but the "Library" tab is empty, the "Publish" tab has no backend, and Stripe is in demo mode. The goal is to create a shippable weekend sprint that adds the three things making it sellable: a public gallery (distribution), play links (virality), and real monetization (revenue).

The existing `src/ui/main.ts` is the central orchestrator — it manages tabs, the kernel, and all UI wiring. New gallery/play-link features integrate here. Cartridge data lives in `src/ui/cartridges.ts` (examples) and `src/ui/marketplace.ts` (paid listings). The PNG steganography in `src/kernel/png-cart.ts` is the thumbnail/artifact engine.

## Goals / Non-Goals

**Goals:**
- Public gallery page replacing the empty Library tab
- Play links (`/p/<id>`) that load and run cartridges instantly
- Real Stripe checkout for cartridge sales + Creator Pass
- AI-first onboarding: Create tab as default landing
- One-click publish from Studio → Gallery
- All shippable in a weekend, no new dependencies

**Non-Goals:**
- User accounts / auth (use localStorage for pro status)
- Database (JSON files in `public/cartridges/` for weekend scale)
- Webhook server-side verification (trust URL params for v1)
- Creator payouts (manual for now)
- Mobile-native app
- Multiplayer / real-time features

## Decisions

### Decision 1: Cartridge storage as static JSON files

Store published cartridges as JSON files in `public/cartridges/` with an `index.json` manifest. No database needed for weekend scale (hundreds of cartridges, not millions).

**Alternatives considered:**
- Vercel KV: adds dependency, requires setup, overkill for launch
- SQLite (better-sqlite3): serverless-compatible but adds native dep
- Client-side only (localStorage): doesn't allow sharing/gallery

**Rationale:** Static files are trivially deployable, instantly cacheable, and the gallery can grow to thousands of entries before needing a real DB. The `index.json` is the single read for gallery listing — one request.

### Decision 2: Play links via client-side routing

Play links resolve via the same SPA — `/p/<id>` triggers a hash route that fetches the cartridge and boots the kernel. No server-side rendering needed.

**Alternatives considered:**
- SSR per cartridge: requires framework, overkill
- Separate HTML per cartridge: loses the SPA kernel state

**Rationale:** The kernel is already browser-only. Play links are just deep links into the existing SPA. Open Graph meta tags are injected client-side via `document.title` and `document.querySelector('meta[property]')` updates — sufficient for social crawlers that execute JS.

### Decision 3: Gallery as a view within existing tab system

The gallery renders inside the existing "Library" tab rather than a separate route. Cartridge detail views are a sub-state within the tab.

**Alternatives considered:**
- Separate `/gallery` route: requires router, more code
- Modal overlay: doesn't support direct linking

**Rationale:** The tab system already exists. Adding gallery state to the Library tab is the smallest change. Cartridge detail is a "panel swap" within the tab content area — same pattern as existing tab switching.

### Decision 4: Pro status in localStorage with Stripe success redirect

On successful checkout (detected via `?checkout=success`), set `localStorage.getItem('bitweaver_pro') === 'true'`. No server-side session needed.

**Alternatives considered:**
- JWT sessions: requires auth infrastructure
- Stripe customer lookup: requires server-side integration

**Rationale:** Weekend scope. The $9/mo pass is a soft gate — if a user clears localStorage and loses pro status, they re-subscribe. Acceptable for launch. Can add Stripe webhook verification later.

### Decision 5: AI-first onboarding via Create tab default

When no cartridge is loaded and the user lands on the site, default to the Create tab with the prompt input focused. The "Studio" code editor is one click away but not the default.

**Alternatives considered:**
- Separate onboarding wizard: too much code for weekend
- Landing page: doesn't get users making immediately

**Rationale:** The "aha moment" is seeing a cartridge play. Fastest path: type prompt → see result. The existing `btn-cerebras-gen` handler already does generation — we just surface it.

## Risks / Trade-offs

| Risk | Mitigation |
|------|------------|
| Social crawlers don't execute JS for OG tags | Acceptable for v1. Can add server-side meta later. Twitter/OG still get URL. |
| Static JSON doesn't scale past ~10k cartridges | Reindex periodically, or migrate to KV when needed. Not a weekend concern. |
| Stripe keys in env vars need Vercel config | Document in README. Demo mode fallback keeps it working without keys. |
| No server-side purchase verification | Soft-gate only. Real verification post-launch with webhooks. |
| Gallery empty at launch | Seed with 5-10 built-in cartridges from `src/ui/cartridges.ts` |

## Migration Plan

1. Create `public/cartridges/index.json` with seeded entries from existing example cartridges
2. Deploy Vercel functions with Stripe env vars configured
3. Verify play links resolve on production domain
4. Test checkout flow in Stripe test mode
5. Switch to live keys when ready

Rollback: Remove the gallery tab, revert `main.ts` routing. Cartridge files are additive — no data migration needed.
