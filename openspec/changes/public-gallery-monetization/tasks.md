## 1. Cartridge Storage Foundation

- [ ] 1.1 Create `public/cartridges/` directory with `index.json` manifest schema and seed 5 cartridges from existing `src/ui/cartridges.ts` examples
  - Files: `public/cartridges/index.json`, `public/cartridges/cart-<id>.json` (5 files)
  - Verify: `index.json` parses, contains 5 entries with id, title, author, tags, plays, thumbnail

- [ ] 1.2 Create `src/ui/gallery-data.ts` module with `fetchCartridgeIndex()`, `fetchCartridge(id)`, and `recordPlay(id)` functions
  - Files: `src/ui/gallery-data.ts`
  - Verify: Functions return correct data shapes; `fetchCartridgeIndex()` returns array; invalid ID returns null

## 2. Public Gallery UI

- [ ] 2.1 Build gallery grid component in Library tab — render cartridge cards from index with thumbnail, title, play count
  - Files: `src/ui/gallery.ts`, `src/ui/main.ts` (Library tab wiring)
  - Verify: Library tab shows grid of seed cartridges; empty state renders when index is empty

- [ ] 2.2 Implement sorting (trending/new/top) and tag filtering in gallery
  - Files: `src/ui/gallery.ts`
  - Verify: Clicking "Trending" sorts by plays descending; clicking a tag filters the grid

- [ ] 2.3 Build cartridge detail panel — clicking a card swaps grid for detail view with metadata, playable embed, attribution footer
  - Files: `src/ui/gallery.ts`, `src/ui/main.ts`
  - Verify: Clicking card shows detail; back button returns to grid; cartridge auto-plays in embedded canvas

## 3. Play Links

- [ ] 3.1 Add `/p/<id>` route handler in `main.ts` — parse ID, fetch cartridge, boot kernel, render minimal player chrome
  - Files: `src/ui/main.ts`
  - Verify: Navigating to `/p/<test-id>` loads and plays the cartridge; invalid ID shows "not found" with gallery link

- [ ] 3.2 Add Open Graph meta tag injection for social previews (title, description, thumbnail image)
  - Files: `src/ui/main.ts`
  - Verify: `document.title` and OG meta tags update when play link loads; inspect DOM to confirm

- [ ] 3.3 Add "Copy play link" button on detail panel and after publish — copies `window.location.origin + /p/<id>` to clipboard
  - Files: `src/ui/gallery.ts`
  - Verify: Clicking button copies URL; toast "Link copied" appears; pasted URL is correct

## 4. Cartridge Publishing

- [ ] 4.1 Add "Publish to Gallery" button in Studio tab — prompts for title/description/tags, captures canvas thumbnail, writes cartridge JSON
  - Files: `src/ui/main.ts`, `src/ui/gallery-data.ts` (add `publishCartridge()` function)
  - Verify: Publishing adds entry to `index.json`; cartridge file exists in `public/cartridges/`; play link works

- [ ] 4.2 Generate unique cartridge ID (8-char alphanumeric) at publish time
  - Files: `src/ui/gallery-data.ts`
  - Verify: Two publishes produce different IDs; IDs match `[a-z0-9]{8}` pattern

## 5. Stripe Live Checkout

- [ ] 5.1 Update `api/create-checkout-session.ts` to use live Stripe keys when env var present; keep demo mode fallback
  - Files: `api/create-checkout-session.ts`
  - Verify: With `STRIPE_SECRET_KEY` set, returns real Stripe session URL; without, returns demo redirect

- [ ] 5.2 Wire "Buy" buttons on paid cartridges to checkout API; wire "Creator Pass" button to subscription checkout
  - Files: `src/ui/marketplace.ts`, `src/ui/main.ts`
  - Verify: Clicking "Buy" redirects to Stripe; Creator Pass button creates subscription session

- [ ] 5.3 Handle checkout success redirect (`?checkout=success`) — set pro status in localStorage, show confirmation
  - Files: `src/ui/main.ts`
  - Verify: Visiting `/?checkout=success&plan=pro` sets `localStorage.bitweaver_pro = 'true'`; badge updates to "CREATOR"

- [ ] 5.4 Show pro badge in header based on localStorage state
  - Files: `src/ui/main.ts`, `index.html` (if badge element missing)
  - Badge shows "COMMUNITY" by default; "CREATOR" when pro

## 6. AI-First Onboarding

- [ ] 6.1 Make Create tab the default landing state — focus the prompt input on load when no cartridge is active
  - Files: `src/ui/main.ts`
  - Verify: Landing on site with empty state shows Create tab active; prompt input is focused

- [ ] 6.2 Auto-playtest after generation — after AI API returns, compile and boot without user action
  - Files: `src/ui/main.ts` (existing generation handler)
  - Verify: After generation completes, kernel frame loop starts automatically; user sees cartridge running

- [ ] 6.3 Add "Publish" button in Create tab post-generation — flows to gallery publishing (reuses task 4.1)
  - Files: `src/ui/main.ts`
  - Verify: After generating, clicking "Publish" opens metadata prompt and publishes to gallery

- [ ] 6.4 Surface local template fallback — genre shapes in Create tab generate offline without API
  - Files: `src/ui/main.ts`, `src/kernel/generator.ts`
  - Verify: Clicking a genre shape generates and plays a cartridge without network request

## 7. Integration & Deploy

- [ ] 7.1 Add Stripe env vars to Vercel config; verify build succeeds with `npm run build`
  - Files: `.env.example` (document required keys), `README.md` (setup section)
  - Verify: `npm run build` passes; `npm run typecheck` passes; `npm test` passes

- [ ] 7.2 Deploy to Vercel preview; smoke test: gallery loads, play link works, Stripe demo mode redirects correctly
  - Files: none (config only)
  - Verify: Preview URL shows gallery with seed cartridges; `/p/<id>` plays; buy buttons work in demo
