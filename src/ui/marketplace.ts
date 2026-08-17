/**
 * BitWeaver — Cartridge Marketplace & Commercial Hub
 * 
 * Shows community cartridges, pro developer features, monetization tools,
 * and Stripe checkout integration.
 */

export interface MarketCartridge {
  id: string;
  name: string;
  author: string;
  description: string;
  priceUsd: number;
  salesCount: number;
  rating: number;
  tags: string[];
  isProOnly?: boolean;
}

export const MARKET_CARTRIDGES: MarketCartridge[] = [
  {
    id: "neon-cyber-racer",
    name: "Neon Cyber Racer",
    author: "0xPixelGhost",
    description: "High-octane pseudo-3D racer with CRT phosphor trails and procedural synthwave soundtrack.",
    priceUsd: 4.99,
    salesCount: 428,
    rating: 4.9,
    tags: ["3D", "Racing", "Synth"],
    isProOnly: false,
  },
  {
    id: "void-dungeon-crawler",
    name: "Void Crawler: Depths",
    author: "LispMage",
    description: "Turn-based roguelike with 16 procedurally generated dungeon tiers and inventory crafting.",
    priceUsd: 7.99,
    salesCount: 812,
    rating: 4.8,
    tags: ["Roguelike", "RPG", "Fennel"],
    isProOnly: false,
  },
  {
    id: "quantum-cellular-lab",
    name: "Quantum Cellular Lab",
    author: "BitWeaverCore",
    description: "Multi-rule cellular automata synthesizer with real-time waveform audio modulation.",
    priceUsd: 3.50,
    salesCount: 230,
    rating: 4.7,
    tags: ["Simulation", "Generative", "Audio"],
    isProOnly: false,
  },
  {
    id: "bit-shmup-pro",
    name: "Vector Valkyrie X",
    author: "NeoArcade",
    description: "Bullet-hell arcade shmup with custom particle physics and boss fight patterns.",
    priceUsd: 9.99,
    salesCount: 1240,
    rating: 5.0,
    tags: ["Arcade", "Action", "Pro"],
    isProOnly: true,
  },
];

export async function initiateCheckout(options: {
  type: "pro_pass" | "cartridge_license";
  cartridgeName?: string;
  price?: number;
}): Promise<{ url: string; live: boolean }> {
  try {
    const res = await fetch("/api/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: options.type,
        cartridgeName: options.cartridgeName,
        price: options.price,
        successUrl: window.location.origin + `?checkout=success&plan=${options.type === "pro_pass" ? "pro" : "cart"}`,
        cancelUrl: window.location.origin + "?checkout=cancel",
      }),
    });

    if (res.ok) {
      const data = await res.json();
      return { url: data.url, live: data.live };
    }
  } catch (e) {
    console.warn("Serverless checkout route offline, using client fallback:", e);
  }

  // Client-side fallback for offline/preview environments
  return {
    url: window.location.origin + `?checkout=success&plan=${options.type === "pro_pass" ? "pro" : "cart"}&fallback=true`,
    live: false,
  };
}
