/**
 * BitWeaver — Web UI Entry Point & Studio Workstation
 */

import { BitWeaverKernel } from "../kernel/kernel.js";
import { CRTRenderer, DEFAULT_CRT_PARAMS } from "../crt/renderer.js";
import { CARTRIDGES } from "./cartridges.js";
import { CartridgeGenerator } from "../kernel/generator.js";
import { CartridgePNG } from "../kernel/png-cart.js";
import { MARKET_CARTRIDGES, initiateCheckout } from "./marketplace.js";

// ── DOM Elements ──────────────────────────────────────────────────

const canvas = document.getElementById("screen") as HTMLCanvasElement;
const editor = document.getElementById("editor") as HTMLTextAreaElement;
const statusEl = document.getElementById("status") as HTMLDivElement;
const cartNameEl = document.getElementById("cart-name") as HTMLSpanElement;
const fpsEl = document.getElementById("fps") as HTMLSpanElement;

// Main Header Tabs
const tabButtons = document.querySelectorAll<HTMLButtonElement>(".bw-tab-btn");
const tabPanels = document.querySelectorAll<HTMLDivElement>(".bw-tab-content");

// Studio Actions
const btnRun = document.getElementById("btn-run") as HTMLButtonElement;
const btnStop = document.getElementById("btn-stop") as HTMLButtonElement;
const btnExample = document.getElementById("btn-example") as HTMLButtonElement;
const btnStats = document.getElementById("btn-stats") as HTMLButtonElement;
const btnCrt = document.getElementById("btn-crt") as HTMLButtonElement;
const btnMute = document.getElementById("btn-mute") as HTMLButtonElement;
const btnExportPng = document.getElementById("btn-export-png") as HTMLButtonElement;
const btnImportPng = document.getElementById("btn-import-png") as HTMLButtonElement;
const fileInput = document.getElementById("file-input") as HTMLInputElement;
const btnShare = document.getElementById("btn-share") as HTMLButtonElement;

// Generator Panel Elements
const genGenre = document.getElementById("gen-genre") as HTMLSelectElement;
const aiPromptInput = document.getElementById("ai-prompt") as HTMLTextAreaElement;
const cerebrasKeyInput = document.getElementById("cerebras-key") as HTMLInputElement;
const btnCerebrasGen = document.getElementById("btn-cerebras-gen") as HTMLButtonElement;
const btnSynthesize = document.getElementById("btn-synthesize") as HTMLButtonElement;

// Marketplace / Pro Panel Elements
const marketListEl = document.getElementById("market-list") as HTMLDivElement;
const btnBuyPro = document.getElementById("btn-buy-pro") as HTMLButtonElement;
const proBadgeEl = document.getElementById("pro-status-badge") as HTMLSpanElement;
const toastEl = document.getElementById("bw-toast") as HTMLDivElement;

// Profiler overlay elements
const profilerEl = document.getElementById("bw-profiler") as HTMLDivElement;
const pfFps = document.getElementById("pf-fps") as HTMLSpanElement;
const pfFrame = document.getElementById("pf-frame") as HTMLSpanElement;
const pfPixels = document.getElementById("pf-pixels") as HTMLSpanElement;
const pfVm = document.getElementById("pf-vm") as HTMLSpanElement;
const pfCoverage = document.getElementById("pf-coverage") as HTMLSpanElement;

// ── State ─────────────────────────────────────────────────────────

let kernel: BitWeaverKernel;
let crt: CRTRenderer | null = null;
let useCrt = true;
let showStats = false;
let lastFrameTime = 0;
let frameCount = 0;
let fps = 0;
let isPro = localStorage.getItem("bitweaver_pro") === "true";

// ── Initialization ────────────────────────────────────────────────

async function init(): Promise<void> {
  setStatus("booting kernel...", "");

  kernel = new BitWeaverKernel({ enableAudio: true, enableInput: true });

  try {
    await kernel.init();
  } catch (e) {
    setStatus(`init failed: ${(e as Error).message}`, "error");
    return;
  }

  // Restore stored Cerebras key
  const savedKey = localStorage.getItem("cerebras_api_key");
  if (savedKey && cerebrasKeyInput) {
    cerebrasKeyInput.value = savedKey;
  }

  // Set up the CRT renderer.
  try {
    crt = new CRTRenderer(canvas, DEFAULT_CRT_PARAMS);
    resizeCanvas();
  } catch {
    useCrt = false;
    btnCrt.textContent = "CRT:OFF";
    setStatus("WebGL unavailable — using direct 2D canvas", "");
  }

  // Check URL params for shared cartridge or checkout return
  checkUrlParams();

  // If no cart loaded from URL, load default
  if (!editor.value.trim()) {
    editor.value = CARTRIDGES[0].source;
  }
  loadCartridge();

  // Render marketplace
  renderMarketplace();
  updateProStatus();

  // Start the animation loop.
  requestAnimationFrame(loop);
  setStatus("ready — press RUN ▶", "");
}

// ── Animation Loop ────────────────────────────────────────────────

function loop(now: number): void {
  frameCount++;
  if (now - lastFrameTime >= 1000) {
    fps = frameCount;
    frameCount = 0;
    lastFrameTime = now;
    fpsEl.textContent = `${fps} fps`;
  }

  // Execute kernel frame
  kernel.frame();

  // Render output
  if (useCrt && crt) {
    crt.render(kernel.fb.data, kernel.palette.raw());
  } else {
    const ctx = canvas.getContext("2d")!;
    kernel.render(ctx, canvas.width, canvas.height);
  }

  // Update telemetry overlay
  if (showStats) {
    const agg = kernel.profiler.getAggregate();
    const cur = kernel.profiler.getCurrent();
    pfFps.textContent = agg.fps.toFixed(0);
    pfFrame.textContent = `${agg.avgFrameTime.toFixed(1)}ms`;
    pfPixels.textContent = String(cur.pixelWrites);
    pfVm.textContent = String(cur.vmCalls);
    pfCoverage.textContent = `${cur.framebufferCoverage.toFixed(0)}%`;
  }

  requestAnimationFrame(loop);
}

// ── Cartridge Loading & Execution ─────────────────────────────────

function loadCartridge(): void {
  const source = editor.value;
  try {
    kernel.loadCartridge(source);
    const meta = kernel.getCartridgeMeta();
    cartNameEl.textContent = meta ? `${meta.name} v${meta.version}` : "custom cart";
    setStatus("cartridge compiled — RUN ▶", "");
  } catch (e) {
    setStatus(`compile error: ${(e as Error).message}`, "error");
  }
}

function run(): void {
  loadCartridge();
  if (kernel.hasCartridge()) {
    kernel.start();
    setStatus("running kernel", "running");
    btnRun.classList.add("bw-btn-active");
    btnStop.classList.remove("bw-btn-active");
  }
}

function stop(): void {
  kernel.stop();
  setStatus("halted", "");
  btnRun.classList.remove("bw-btn-active");
  btnStop.classList.add("bw-btn-active");
}

// ── Sharing, PNG Steganography & Generator ────────────────────────

function shareCartridge(): void {
  const source = editor.value;
  const encoded = encodeURIComponent(btoa(source));
  const url = `${window.location.origin}${window.location.pathname}#cart=${encoded}`;
  navigator.clipboard.writeText(url).then(() => {
    showToast("Cartridge link copied to clipboard! 🔗");
  }).catch(() => {
    showToast("URL hash updated! Copy from browser address bar.");
    window.location.hash = `cart=${encoded}`;
  });
}

function exportPngCard(): void {
  const meta = kernel.getCartridgeMeta();
  const name = meta?.name || "untitled";
  const author = meta?.author || "anonymous";
  const source = editor.value;

  const cardCanvas = CartridgePNG.exportCard(kernel.fb.data, name, author, source);
  const link = document.createElement("a");
  link.download = `${name}.png`;
  link.href = cardCanvas.toDataURL("image/png");
  link.click();
  showToast(`Exported ${name}.png cartridge card! 💾`);
}

function importPngFile(file: File): void {
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = img.width;
      tempCanvas.height = img.height;
      const ctx = tempCanvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, img.width, img.height);
      const extracted = CartridgePNG.extractFromImageData(imgData);

      if (extracted) {
        editor.value = extracted.source;
        switchTab("studio");
        run();
        showToast(`Loaded cartridge: ${extracted.name} by ${extracted.author} ✨`);
      } else {
        showToast("Error: No BitWeaver signature in this PNG image.", true);
      }
    };
    img.src = e.target?.result as string;
  };
  reader.readAsDataURL(file);
}

async function generateWithCerebras(): Promise<void> {
  const prompt = aiPromptInput?.value.trim() || "A fast-paced cyber arcade space shooter with laser weapons";
  const storedKey = cerebrasKeyInput?.value.trim() || localStorage.getItem("cerebras_api_key") || "";

  if (cerebrasKeyInput && cerebrasKeyInput.value.trim()) {
    localStorage.setItem("cerebras_api_key", cerebrasKeyInput.value.trim());
  }

  btnCerebrasGen.disabled = true;
  btnCerebrasGen.textContent = "⚡ CEREBRAS INFERRING...";

  try {
    const res = await fetch("/api/generate-cartridge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, apiKey: storedKey }),
    });

    const data = await res.json();
    if (data.success && data.source) {
      editor.value = data.source;
      switchTab("studio");
      run();
      showToast("⚡ Generated by Cerebras Llama-3.3 (1,800 tok/s)!");
      btnCerebrasGen.disabled = false;
      btnCerebrasGen.textContent = "⚡ GENERATE WITH CEREBRAS AI";
      return;
    }
  } catch (e) {
    console.warn("Cerebras route offline, falling back to procedural synthesizer:", e);
  }

  // Fallback to local procedural generator if serverless endpoint or API key unavailable
  synthesizeCartridge();
  showToast("Synthesized via Procedural Micro-Kernel Engine ✨");
  btnCerebrasGen.disabled = false;
  btnCerebrasGen.textContent = "⚡ GENERATE WITH CEREBRAS AI";
}

function synthesizeCartridge(): void {
  const genre = (genGenre?.value || "random") as any;
  const promptTitle = aiPromptInput?.value.trim().split(" ").slice(0, 3).join("-").toLowerCase().replace(/[^a-z0-9-]/g, "") || undefined;
  const gen = CartridgeGenerator.generate({ genre, title: promptTitle, author: isPro ? "pro-creator" : "synth-ai" });
  editor.value = gen.source;
  switchTab("studio");
  run();
  showToast(`⚡ Synthesized ${gen.name} [${genre}]!`);
}

// ── Marketplace & Monetization ────────────────────────────────────

function renderMarketplace(): void {
  if (!marketListEl) return;
  marketListEl.innerHTML = "";

  MARKET_CARTRIDGES.forEach((cart) => {
    const card = document.createElement("div");
    card.className = "bw-market-card";
    card.innerHTML = `
      <div class="bw-market-header">
        <div>
          <h3 class="bw-market-title">${cart.name}</h3>
          <span class="bw-market-author">by ${cart.author}</span>
        </div>
        <span class="bw-market-price">$${cart.priceUsd.toFixed(2)}</span>
      </div>
      <p class="bw-market-desc">${cart.description}</p>
      <div class="bw-market-footer">
        <div class="bw-market-tags">
          ${cart.tags.map((t) => `<span class="bw-tag">${t}</span>`).join("")}
        </div>
        <button class="bw-btn bw-btn-primary btn-play-cart" data-id="${cart.id}">
          ${cart.isProOnly && !isPro ? "PRO ONLY" : "PLAY / BUY"}
        </button>
      </div>
    `;

    const playBtn = card.querySelector(".btn-play-cart") as HTMLButtonElement;
    playBtn.addEventListener("click", async () => {
      if (cart.isProOnly && !isPro) {
        switchTab("pro");
        showToast("Upgrade to BitWeaver Pro to unlock this cartridge!", true);
        return;
      }

      // Check if buying or instant playing
      const checkout = await initiateCheckout({
        type: "cartridge_license",
        cartridgeName: cart.name,
        price: cart.priceUsd,
      });

      if (checkout.live) {
        window.location.href = checkout.url;
      } else {
        // Instant load demo
        const gen = CartridgeGenerator.generate({ title: cart.name, genre: "rogue" });
        editor.value = gen.source;
        switchTab("studio");
        run();
        showToast(`Unlocked & Loaded ${cart.name}!`);
      }
    });

    marketListEl.appendChild(card);
  });
}

async function handleBuyPro(): Promise<void> {
  btnBuyPro.disabled = true;
  btnBuyPro.textContent = "INITIALIZING STRIPE...";

  try {
    const result = await initiateCheckout({ type: "pro_pass" });
    if (result.live) {
      window.location.href = result.url;
    } else {
      // Test mode instant unlock
      isPro = true;
      localStorage.setItem("bitweaver_pro", "true");
      updateProStatus();
      showToast("🎉 BitWeaver Pro Pass Activated! (Stripe Test Checkout)");
      btnBuyPro.textContent = "PRO PASS ACTIVE ✓";
      btnBuyPro.classList.add("bw-btn-active");
    }
  } catch (e) {
    showToast("Checkout error. Please retry.", true);
    btnBuyPro.disabled = false;
    btnBuyPro.textContent = "GET PRO PASS ($29)";
  }
}

function updateProStatus(): void {
  if (proBadgeEl) {
    proBadgeEl.textContent = isPro ? "PRO LICENSE: ACTIVE" : "TIER: COMMUNITY";
    proBadgeEl.className = isPro ? "bw-badge-pro" : "bw-badge-community";
  }
}

// ── UI Helpers & URL Parsing ──────────────────────────────────────

function switchTab(tabId: string): void {
  tabButtons.forEach((btn) => {
    btn.classList.toggle("bw-tab-active", btn.dataset.tab === tabId);
  });
  tabPanels.forEach((p) => {
    p.classList.toggle("bw-tab-panel-active", p.id === `tab-${tabId}`);
  });
}

function checkUrlParams(): void {
  const hash = window.location.hash;
  if (hash.startsWith("#cart=")) {
    try {
      const b64 = decodeURIComponent(hash.replace("#cart=", ""));
      const code = atob(b64);
      editor.value = code;
      showToast("Loaded cartridge from shared link!");
    } catch { /* ignore parse error */ }
  }

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get("checkout") === "success") {
    isPro = true;
    localStorage.setItem("bitweaver_pro", "true");
    showToast("🎉 Payment Successful! BitWeaver Pro License Unlocked.");
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

function setStatus(msg: string, cls: string): void {
  statusEl.textContent = msg;
  statusEl.className = "bw-status" + (cls ? ` ${cls}` : "");
}

function showToast(msg: string, isError = false): void {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.className = "bw-toast" + (isError ? " bw-toast-error" : "") + " bw-toast-show";
  setTimeout(() => {
    toastEl.classList.remove("bw-toast-show");
  }, 3200);
}

function resizeCanvas(): void {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  crt?.resize(canvas.width, canvas.height);
}

// ── Event Listeners ───────────────────────────────────────────────

btnRun.addEventListener("click", run);
btnStop.addEventListener("click", stop);

btnExample.addEventListener("click", () => {
  const current = editor.value;
  const idx = CARTRIDGES.findIndex((c) => c.source === current);
  const next = CARTRIDGES[(idx + 1) % CARTRIDGES.length];
  editor.value = next.source;
  loadCartridge();
  run();
  showToast(`Loaded: ${next.meta.name} [${next.meta.version}]`);
});

btnShare.addEventListener("click", shareCartridge);
btnExportPng.addEventListener("click", exportPngCard);
btnImportPng.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) importPngFile(file);
});

btnCerebrasGen.addEventListener("click", generateWithCerebras);
btnSynthesize.addEventListener("click", synthesizeCartridge);
btnBuyPro.addEventListener("click", handleBuyPro);

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    if (tab) switchTab(tab);
  });
});

btnCrt.addEventListener("click", () => {
  useCrt = !useCrt;
  btnCrt.textContent = useCrt ? "CRT:ON" : "CRT:OFF";
  btnCrt.classList.toggle("bw-btn-active", useCrt);
});

btnStats.addEventListener("click", () => {
  showStats = !showStats;
  profilerEl.style.display = showStats ? "block" : "none";
  btnStats.classList.toggle("bw-btn-active", showStats);
});

btnMute.addEventListener("click", () => {
  kernel.audio.setMuted(!kernel.audio.muted);
  btnMute.textContent = kernel.audio.muted ? "🔇" : "♪";
  btnMute.classList.toggle("bw-btn-active", !kernel.audio.muted);
});

// Drag and drop PNG cart onto screen canvas
canvas.addEventListener("dragover", (e) => e.preventDefault());
canvas.addEventListener("drop", (e) => {
  e.preventDefault();
  const file = e.dataTransfer?.files[0];
  if (file && file.type.includes("image")) {
    importPngFile(file);
  }
});

window.addEventListener("resize", resizeCanvas);

// ── Boot ──────────────────────────────────────────────────────────

init();
