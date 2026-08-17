/**
 * BitWeaver — Gallery Data Layer
 *
 * Fetch, publish, and manage public cartridges stored as static JSON.
 * No database — weekend-scale architecture with index.json manifest.
 */

export interface CartridgeIndexEntry {
  id: string;
  title: string;
  author: string;
  version: string;
  description: string;
  tags: string[];
  plays: number;
  rating: number;
  price: number;
  filename: string;
}

export interface CartridgeIndex {
  version: number;
  cartridges: CartridgeIndexEntry[];
}

export interface Cartridge extends CartridgeIndexEntry {
  thumbnail: string;
  source: string;
}

export type SortMode = "trending" | "new" | "top";

// ── Fetch ─────────────────────────────────────────────────────────

export async function fetchCartridgeIndex(): Promise<CartridgeIndexEntry[]> {
  try {
    const res = await fetch("/cartridges/index.json");
    if (!res.ok) return [];
    const data: CartridgeIndex = await res.json();
    return data.cartridges;
  } catch {
    return [];
  }
}

export async function fetchCartridge(id: string): Promise<Cartridge | null> {
  try {
    const res = await fetch(`/cartridges/cart-${id}.json`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// ── Play Tracking ─────────────────────────────────────────────────

const PLAY_CACHE_KEY = "bitweaver_plays";

function getPlayCache(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(PLAY_CACHE_KEY) || "{}");
  } catch {
    return {};
  }
}

function savePlayCache(cache: Record<string, number>): void {
  localStorage.setItem(PLAY_CACHE_KEY, JSON.stringify(cache));
}

export function recordPlay(id: string): number {
  const cache = getPlayCache();
  cache[id] = (cache[id] || 0) + 1;
  savePlayCache(cache);
  return cache[id];
}

export function getLocalPlays(id: string): number {
  return getPlayCache()[id] || 0;
}

// ── Sorting & Filtering ───────────────────────────────────────────

export function sortCartridges(carts: CartridgeIndexEntry[], mode: SortMode): CartridgeIndexEntry[] {
  const sorted = [...carts];
  switch (mode) {
    case "trending":
      return sorted.sort((a, b) => b.plays - a.plays);
    case "new":
      return sorted.reverse();
    case "top":
      return sorted.sort((a, b) => b.rating - a.rating);
  }
}

export function filterByTag(carts: CartridgeIndexEntry[], tag: string | null): CartridgeIndexEntry[] {
  if (!tag) return carts;
  return carts.filter((c) => c.tags.includes(tag));
}

export function getAllTags(carts: CartridgeIndexEntry[]): string[] {
  const tags = new Set<string>();
  carts.forEach((c) => c.tags.forEach((t) => tags.add(t)));
  return [...tags].sort();
}

// ── Publishing ────────────────────────────────────────────────────

function generateId(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  for (let i = 0; i < 8; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

export interface PublishInput {
  title: string;
  author: string;
  description: string;
  tags: string[];
  source: string;
  thumbnail: string;
}

export function publishCartridge(input: PublishInput): { id: string; playLink: string } {
  const id = generateId();
  const cart: Cartridge = {
    id,
    title: input.title,
    author: input.author || "anonymous",
    version: "1.0.0",
    description: input.description,
    tags: input.tags,
    plays: 0,
    rating: 0,
    price: 0,
    filename: `cart-${id}.json`,
    thumbnail: input.thumbnail,
    source: input.source,
  };

  // Store in localStorage as the runtime publish mechanism
  // (In production this would be a server-side write)
  const published = getPublishedCartridges();
  published[`cart-${id}.json`] = cart;
  localStorage.setItem("bitweaver_published", JSON.stringify(published));

  return { id, playLink: `/p/${id}` };
}

const PUBLISHED_KEY = "bitweaver_published";

export function getPublishedCartridges(): Record<string, Cartridge> {
  try {
    return JSON.parse(localStorage.getItem(PUBLISHED_KEY) || "{}");
  } catch {
    return {};
  }
}

export function getPublishedCartridge(id: string): Cartridge | null {
  const published = getPublishedCartridges();
  return published[`cart-${id}.json`] || null;
}

// Merge published cartridges with index for display
export function getMergedCartridges(indexCarts: CartridgeIndexEntry[]): CartridgeIndexEntry[] {
  const published = getPublishedCartridges();
  const result = [...indexCarts];
  Object.values(published).forEach((cart) => {
    if (!result.find((c) => c.id === cart.id)) {
      result.unshift({
        id: cart.id,
        title: cart.title,
        author: cart.author,
        version: cart.version,
        description: cart.description,
        tags: cart.tags,
        plays: cart.plays + getLocalPlays(cart.id),
        rating: cart.rating,
        price: cart.price,
        filename: cart.filename,
      });
    }
  });
  return result;
}
