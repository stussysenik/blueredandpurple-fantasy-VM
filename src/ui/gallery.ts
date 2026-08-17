/**
 * BitWeaver — Public Gallery UI
 *
 * Renders the cartridge gallery grid, sorting, tag filtering,
 * detail panel, and play link sharing. Lives in the Library tab.
 */

import {
  fetchCartridgeIndex,
  fetchCartridge,
  sortCartridges,
  filterByTag,
  getAllTags,
  getMergedCartridges,
  getPublishedCartridge,
  recordPlay,
  getLocalPlays,
  type CartridgeIndexEntry,
  type Cartridge,
  type SortMode,
} from "./gallery-data.js";

// ── State ─────────────────────────────────────────────────────────

let currentSort: SortMode = "trending";
let currentTag: string | null = null;
let galleryCartridges: CartridgeIndexEntry[] = [];
let onPlayCartridge: ((source: string) => void) | null = null;

// ── DOM References (set by initGallery) ──────────────────────────

let galleryRoot: HTMLDivElement;
let toastFn: (msg: string, isError?: boolean) => void;

// ── Init ──────────────────────────────────────────────────────────

export function initGallery(root: HTMLDivElement, toast: (msg: string, isError?: boolean) => void, playFn: (source: string) => void): void {
  galleryRoot = root;
  toastFn = toast;
  onPlayCartridge = playFn;
  renderGallery();
}

// ── Render: Grid View ─────────────────────────────────────────────

async function renderGallery(): Promise<void> {
  const indexCarts = await fetchCartridgeIndex();
  galleryCartridges = getMergedCartridges(indexCarts);

  if (!galleryRoot) return;

  const sorted = sortCartridges(galleryCartridges, currentSort);
  const filtered = filterByTag(sorted, currentTag);
  const allTags = getAllTags(galleryCartridges);

  let html = "";

  // Sort controls
  html += `<div class="bw-gallery-controls">`;
  html += `<div class="bw-gallery-sort">`;
  (["trending", "new", "top"] as SortMode[]).forEach((mode) => {
    html += `<button class="bw-sort-btn${currentSort === mode ? " bw-sort-active" : ""}" data-sort="${mode}">${mode.charAt(0).toUpperCase() + mode.slice(1)}</button>`;
  });
  html += `</div>`;

  // Tag filters
  if (allTags.length > 0) {
    html += `<div class="bw-gallery-tags">`;
    html += `<button class="bw-tag-filter${currentTag === null ? " bw-tag-active" : ""}" data-tag="">All</button>`;
    allTags.forEach((tag) => {
      html += `<button class="bw-tag-filter${currentTag === tag ? " bw-tag-active" : ""}" data-tag="${tag}">${tag}</button>`;
    });
    html += `</div>`;
  }
  html += `</div>`;

  // Grid or empty state
  if (filtered.length === 0) {
    html += `
      <div class="bw-gallery-empty">
        <div class="bw-empty-glyph">⌁</div>
        <h3>No cartridges yet</h3>
        <p>Be the first to publish a cartridge to the gallery.</p>
      </div>`;
  } else {
    html += `<div class="bw-gallery-grid">`;
    filtered.forEach((cart) => {
      const totalPlays = cart.plays + getLocalPlays(cart.id);
      html += `
        <div class="bw-gallery-card" data-id="${cart.id}">
          <div class="bw-gallery-card-thumb">
            <div class="bw-gallery-card-canvas" data-id="${cart.id}"></div>
          </div>
          <div class="bw-gallery-card-info">
            <h3 class="bw-gallery-card-title">${escapeHtml(cart.title)}</h3>
            <span class="bw-gallery-card-author">by ${escapeHtml(cart.author)}</span>
            <div class="bw-gallery-card-meta">
              <span class="bw-gallery-card-plays">▶ ${formatPlays(totalPlays)}</span>
              ${cart.rating > 0 ? `<span class="bw-gallery-card-rating">★ ${cart.rating.toFixed(1)}</span>` : ""}
            </div>
            <div class="bw-gallery-card-tags">
              ${cart.tags.map((t) => `<span class="bw-tag">${escapeHtml(t)}</span>`).join("")}
            </div>
          </div>
        </div>`;
    });
    html += `</div>`;
  }

  galleryRoot.innerHTML = html;

  // Wire events
  galleryRoot.querySelectorAll<HTMLButtonElement>("[data-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentSort = btn.dataset.sort as SortMode;
      renderGallery();
    });
  });

  galleryRoot.querySelectorAll<HTMLButtonElement>("[data-tag]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentTag = btn.dataset.tag || null;
      renderGallery();
    });
  });

  galleryRoot.querySelectorAll<HTMLElement>("[data-id]").forEach((card) => {
    card.addEventListener("click", () => {
      const id = card.dataset.id!;
      openDetail(id);
    });
  });
}

// ── Render: Detail View ──────────────────────────────────────────

async function openDetail(id: string): Promise<void> {
  // Try published first, then fetch from static
  let cart = getPublishedCartridge(id);
  if (!cart) {
    cart = await fetchCartridge(id);
  }
  if (!cart) {
    toastFn("Cartridge not found.", true);
    return;
  }

  recordPlay(id);

  if (!galleryRoot) return;

  const playUrl = `${window.location.origin}/p/${cart.id}`;

  galleryRoot.innerHTML = `
    <div class="bw-detail">
      <button class="bw-detail-back" id="btn-detail-back">← Back to gallery</button>
      <div class="bw-detail-content">
        <div class="bw-detail-main">
          <h2 class="bw-detail-title">${escapeHtml(cart.title)}</h2>
          <div class="bw-detail-meta">
            <span class="bw-detail-author">by ${escapeHtml(cart.author)}</span>
            <span class="bw-detail-plays">▶ ${formatPlays(cart.plays + getLocalPlays(cart.id))}</span>
            ${cart.rating > 0 ? `<span class="bw-detail-rating">★ ${cart.rating.toFixed(1)}</span>` : ""}
          </div>
          <p class="bw-detail-desc">${escapeHtml(cart.description)}</p>
          <div class="bw-detail-tags">
            ${cart.tags.map((t) => `<span class="bw-tag">${escapeHtml(t)}</span>`).join("")}
          </div>
          <div class="bw-detail-actions">
            <button class="bw-btn bw-btn-primary" id="btn-detail-play">▶ Play</button>
            <button class="bw-btn" id="btn-detail-copy">Copy play link</button>
          </div>
        </div>
        <div class="bw-detail-embed">
          <div class="bw-detail-canvas-wrap">
            <div class="bw-detail-running-indicator">CLICK PLAY</div>
          </div>
          <div class="bw-detail-attribution">
            Made with <strong>BitWeaver</strong> · a tiny game machine
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById("btn-detail-back")!.addEventListener("click", () => {
    renderGallery();
  });

  document.getElementById("btn-detail-play")!.addEventListener("click", () => {
    if (onPlayCartridge && cart) {
      onPlayCartridge(cart.source);
    }
  });

  document.getElementById("btn-detail-copy")!.addEventListener("click", () => {
    navigator.clipboard.writeText(playUrl).then(() => {
      toastFn("Link copied! 🔗");
    }).catch(() => {
      toastFn("Copy failed — URL: " + playUrl, true);
    });
  });
}

// ── Play Link View (for /p/<id> routes) ──────────────────────────

export async function renderPlayLink(id: string, container: HTMLElement): Promise<boolean> {
  let cart = getPublishedCartridge(id);
  if (!cart) {
    cart = await fetchCartridge(id);
  }
  if (!cart) {
    container.innerHTML = `
      <div class="bw-playlink-notfound">
        <h2>Cartridge not found</h2>
        <p>This cartridge doesn't exist or may have been removed.</p>
        <button class="bw-btn bw-btn-primary" id="btn-notfound-gallery">Browse gallery</button>
      </div>
    `;
    document.getElementById("btn-notfound-gallery")!.addEventListener("click", () => {
      window.location.href = "/";
      window.location.reload();
    });
    return false;
  }

  recordPlay(id);

  // Inject OG meta tags
  injectMetaTags(cart);

  const playUrl = `${window.location.origin}/p/${cart.id}`;

  container.innerHTML = `
    <div class="bw-playlink">
      <div class="bw-playlink-header">
        <h2>${escapeHtml(cart.title)}</h2>
        <span class="bw-playlink-author">by ${escapeHtml(cart.author)}</span>
      </div>
      <div class="bw-playlink-canvas-wrap">
        <div class="bw-playlink-running">CLICK TO PLAY</div>
      </div>
      <div class="bw-playlink-actions">
        <button class="bw-btn bw-btn-primary" id="btn-playlink-play">▶ Play</button>
        <button class="bw-btn" id="btn-playlink-copy">Copy link</button>
            <button class="bw-btn" id="btn-playlink-gallery">Browse gallery</button>
      </div>
      <div class="bw-playlink-attribution">
        Made with <strong>BitWeaver</strong> · <a href="/">make tiny worlds</a>
      </div>
    </div>
  `;

  document.getElementById("btn-playlink-play")!.addEventListener("click", () => {
    if (onPlayCartridge && cart) {
      onPlayCartridge(cart.source);
    }
  });

  document.getElementById("btn-playlink-copy")!.addEventListener("click", () => {
    navigator.clipboard.writeText(playUrl).then(() => {
      toastFn("Link copied! 🔗");
    }).catch(() => {
      toastFn("Copy failed", true);
    });
  });

  document.getElementById("btn-playlink-gallery")!.addEventListener("click", () => {
    window.location.href = "/";
    window.location.reload();
  });

  return true;
}

// ── Meta Tags ─────────────────────────────────────────────────────

function injectMetaTags(cart: Cartridge): void {
  document.title = `${cart.title} — BitWeaver`;

  setMeta("og:title", cart.title);
  setMeta("og:description", cart.description);
  setMeta("og:url", `${window.location.origin}/p/${cart.id}`);
  setMeta("og:type", "website");
  setMeta("og:site_name", "BitWeaver");
  setMeta("twitter:card", "summary_large_image");
  setMeta("twitter:title", cart.title);
  setMeta("twitter:description", cart.description);

  if (cart.thumbnail) {
    setMeta("og:image", cart.thumbnail);
    setMeta("twitter:image", cart.thumbnail);
  }
}

function setMeta(property: string, content: string): void {
  let el = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("property", property);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

// ── Helpers ───────────────────────────────────────────────────────

function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function formatPlays(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1) + "k";
  return String(n);
}
