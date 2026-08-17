/**
 * BitWeaver — Web UI Entry Point & Studio Workstation
 */

import { BitWeaverKernel } from "../kernel/kernel.js";
import { CRTRenderer, DEFAULT_CRT_PARAMS } from "../crt/renderer.js";
import { CARTRIDGES } from "./cartridges.js";
import { CartridgeGenerator } from "../kernel/generator.js";
import { CartridgePNG } from "../kernel/png-cart.js";
import { MARKET_CARTRIDGES, initiateCheckout } from "./marketplace.js";
import { createProject, parseProject, serializeProject, PROJECT_EXTENSION } from "../project/project.js";
import { parseMeta } from "../kernel/cartridge.js";
import { initGallery, renderPlayLink } from "./gallery.js";
import { publishCartridge } from "./gallery-data.js";
import { listBitTargets, getBitTarget } from "../kernel/bit-targets.js";
import { distillPrompt, describeDistillation } from "../kernel/prompt-distill.js";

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
const btnControls = document.getElementById("btn-controls") as HTMLButtonElement;
const controlsOverlay = document.getElementById("bw-controls-overlay") as HTMLDivElement;
const controlsHint = document.getElementById("controls-hint") as HTMLDivElement;
const btnSave = document.getElementById("btn-save") as HTMLButtonElement;
const btnLoad = document.getElementById("btn-load") as HTMLButtonElement;
const saveSlotSelector = document.getElementById("save-slot") as HTMLSelectElement;
const btnExportPng = document.getElementById("btn-export-png") as HTMLButtonElement;
const btnImportPng = document.getElementById("btn-import-png") as HTMLButtonElement;
const fileInput = document.getElementById("file-input") as HTMLInputElement;
const btnShare = document.getElementById("btn-share") as HTMLButtonElement;
const btnStartCreate = document.getElementById("btn-start-create") as HTMLButtonElement;
const btnHomeOpen = document.getElementById("btn-home-open") as HTMLButtonElement;
const starterGrid = document.getElementById("starter-grid") as HTMLDivElement;
const btnSaveProject = document.getElementById("btn-save-project") as HTMLButtonElement;
const btnOpenProject = document.getElementById("btn-open-project") as HTMLButtonElement;
const projectFileInput = document.getElementById("project-file-input") as HTMLInputElement;
const btnPublishProject = document.getElementById("btn-publish-project") as HTMLButtonElement;
const btnPublishShare = document.getElementById("btn-publish-share") as HTMLButtonElement;

// Generator Panel Elements
const genGenre = document.getElementById("gen-genre") as HTMLSelectElement;
const aiPromptInput = document.getElementById("ai-prompt") as HTMLTextAreaElement;
const btnCerebrasGen = document.getElementById("btn-cerebras-gen") as HTMLButtonElement;
const btnSynthesize = document.getElementById("btn-synthesize") as HTMLButtonElement;

// Marketplace / Pro Panel Elements
const marketListEl = document.getElementById("market-list") as HTMLDivElement;
const btnBuyPro = document.getElementById("btn-buy-pro") as HTMLButtonElement;
const proBadgeEl = document.getElementById("pro-status-badge") as HTMLSpanElement;
const toastEl = document.getElementById("bw-toast") as HTMLDivElement;

// Gallery Elements
const libraryTabEl = document.getElementById("tab-market") as HTMLDivElement;
const galleryContainer = document.createElement("div");
let inPlayLinkMode = false;
let playLinkId: string | null = null;

// Publish Elements
const btnPublishGallery = document.getElementById("btn-publish-project") as HTMLButtonElement;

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
let showControls = true;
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

  // Set up the CRT renderer (adapts to cartridge target at load time).
  try {
    crt = new CRTRenderer(canvas, getBitTarget(12), DEFAULT_CRT_PARAMS);
    resizeCanvas();
  } catch {
    useCrt = false;
    btnCrt.textContent = "CRT:OFF";
    setStatus("WebGL unavailable — using direct 2D canvas", "");
  }

  // Add bit target selector to the DOM if it doesn't exist.
  setupBitTargetSelector();

  // Run the boot sequence animation
  await runBootSequence();

  // Check URL params for shared cartridge or checkout return
  checkUrlParams();

  // Check for play link route (/p/<id>)
  checkPlayLinkRoute();

  // AI-first onboarding: default to Create tab for new users
  const isReturningUser = localStorage.getItem("bitweaver_visited");
  if (!isReturningUser && !inPlayLinkMode) {
    switchTab("synth");
    localStorage.setItem("bitweaver_visited", "true");
    setTimeout(() => aiPromptInput?.focus(), 100);
  }

  // If no cart loaded from URL, load default
  if (!editor.value.trim()) {
    editor.value = CARTRIDGES[0].source;
  }
  loadCartridge();

  // Render marketplace
  renderMarketplace();
  renderStarterGrid();
  updateProStatus();

  // Init gallery in Library tab
  initGallery(galleryContainer, showToast, (source: string) => {
    editor.value = source;
    switchTab("studio");
    run();
  });

  // Start the animation loop.
  requestAnimationFrame(loop);
  setStatus("ready — press RUN ▶", "");
}

// ── Boot Sequence ─────────────────────────────────────────────────

/**
 * Runs a console boot-up animation on the display canvas.
 * Makes the frontend feel like powering on a real game machine.
 */
async function runBootSequence(): Promise<void> {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const lines = [
    "BITWEAVER FANTASY CONSOLE",
    "",
    "KERNEL v1.1.2837",
    "VM: FENGARI-LUA 5.4",
    "",
    "LOADING SUBSYSTEMS...",
    "  [OK] FRAMEBUFFER ADAPTER",
    "  [OK] PALETTE ENGINE",
    "  [OK] AUDIO MIXER (16CH)",
    "  [OK] INPUT MAPPER",
    "  [OK] CARTRIDGE SLOT",
    "",
    "5 BIT TARGETS AVAILABLE",
    "8/12/16/32/64",
    "",
    "READY.",
  ];

  const w = canvas.width || 512;
  const h = canvas.height || 512;
  const lineHeight = 18;
  const totalHeight = lines.length * lineHeight;
  const startY = h / 2 - totalHeight / 2;

  // Animate lines appearing one by one
  for (let i = 1; i <= lines.length; i++) {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#0a0c14";
    ctx.fillRect(0, 0, w, h);

    // Draw scanlines for CRT feel
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    for (let y = 0; y < h; y += 3) {
      ctx.fillRect(0, y, w, 1);
    }

    // Draw visible lines
    ctx.font = "14px monospace";
    ctx.textBaseline = "middle";
    for (let j = 0; j < i; j++) {
      const line = lines[j];
      const y = startY + j * lineHeight;
      
      // Color coding
      if (line.startsWith("  [OK]")) {
        ctx.fillStyle = "#4ade80";  // green
      } else if (line.startsWith("BITWEAVER")) {
        ctx.fillStyle = "#a78bfa";  // purple
      } else if (line.startsWith("KERNEL") || line.startsWith("VM:")) {
        ctx.fillStyle = "#60a5fa";  // blue
      } else if (line === "READY.") {
        ctx.fillStyle = "#fbbf24";  // amber
      } else if (line.includes("5 BIT")) {
        ctx.fillStyle = "#f472b6";  // pink
      } else {
        ctx.fillStyle = "#94a3b8";  // slate
      }
      
      ctx.fillText(line, 40, y);
    }

    // Blinking cursor
    if (i < lines.length) {
      const cursorY = startY + i * lineHeight;
      const blink = Math.sin(Date.now() * 0.01) > 0;
      if (blink) {
        ctx.fillStyle = "#60a5fa";
        ctx.fillRect(40, cursorY - 6, 10, 12);
      }
    }

    await new Promise((r) => setTimeout(r, 80));
  }

  // Hold the boot screen briefly
  await new Promise((r) => setTimeout(r, 400));

  // Fade out
  for (let alpha = 0; alpha <= 1; alpha += 0.1) {
    ctx.fillStyle = `rgba(10, 12, 20, ${alpha})`;
    ctx.fillRect(0, 0, w, h);
    await new Promise((r) => setTimeout(r, 30));
  }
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
    const target = kernel.getTarget();
    crt.setFramebufferResolution(target.width, target.height);
    const rgba = kernel.fb.toRGBA(kernel.palette.raw());
    crt.renderRGBA(rgba);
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
    const target = kernel.getTarget();
    cartNameEl.textContent = meta
      ? `${meta.name} v${meta.version} [${target.label}]`
      : "custom cart";
    setStatus(`cartridge compiled — ${target.label} ${target.width}×${target.height} — RUN ▶`, "");

    // Update controls hint from cartridge metadata
    if (controlsHint && meta?.controls) {
      controlsHint.textContent = meta.controls;
    }

    // Sync the bit target selector to match the loaded cartridge
    const selector = document.getElementById("bit-target-select") as HTMLSelectElement | null;
    if (selector) {
      selector.value = String(target.id);
      currentBitTarget = target.id;
    }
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

function getSaveSlot(): number {
  return saveSlotSelector ? parseInt(saveSlotSelector.value, 10) || 1 : 1;
}

function saveState(): void {
  if (!kernel.hasCartridge()) {
    showToast("Load a cartridge first.", true);
    return;
  }
  const slot = getSaveSlot();
  kernel.saveState(slot);
  showToast(`Saved to slot ${slot} 💾`);
}

function loadState(): void {
  if (!kernel.hasCartridge()) {
    showToast("Load a cartridge first.", true);
    return;
  }
  const slot = getSaveSlot();
  const ok = kernel.loadState(slot);
  showToast(ok ? `Loaded from slot ${slot} ✓` : `No save in slot ${slot}`, !ok);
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

  const cardCanvas = CartridgePNG.exportCard(kernel.fb.data, name, author, source, kernel.getTarget());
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

  btnCerebrasGen.disabled = true;
  btnCerebrasGen.textContent = "⚡ CEREBRAS INFERRING...";

  try {
    const res = await fetch("/api/generate-cartridge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });

    const data = await res.json();
    if (data.success && data.source) {
      editor.value = data.source;
      switchTab("studio");
      run();
      showToast("⚡ Generated by Cerebras Llama-3.3 (1,800 tok/s)!");
      showPublishPrompt();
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

const STARTER_SHAPES = [
  { genre: "rogue" as const, title: "Explore & survive", detail: "A tiny place with danger and a reason to move." },
  { genre: "plasma" as const, title: "Watch & wonder", detail: "A living picture that changes when you touch it." },
  { genre: "starfield" as const, title: "Move through space", detail: "A fast little journey with a clear destination." },
  { genre: "automata" as const, title: "Grow a system", detail: "Rules collide, patterns emerge, something becomes alive." },
  { genre: "chiptune" as const, title: "Make a rhythm", detail: "A small instrument you can play with your hands." },
];

function renderStarterGrid(): void {
  if (!starterGrid) return;
  starterGrid.innerHTML = STARTER_SHAPES.map((shape) => `
    <button class="bw-starter-card" data-genre="${shape.genre}">
      <span class="bw-starter-swatch" aria-hidden="true"></span>
      <strong>${shape.title}</strong><span>${shape.detail}</span>
    </button>`).join("");
  starterGrid.querySelectorAll<HTMLButtonElement>("[data-genre]").forEach((button) => {
    button.addEventListener("click", () => startFromShape(button.dataset.genre ?? "random"));
  });
}

function startFromShape(genre: string): void {
  const validGenre = STARTER_SHAPES.find((shape) => shape.genre === genre)?.genre ?? "random";
  const generated = CartridgeGenerator.generate({ genre: validGenre, author: "creator" });
  editor.value = generated.source;
  switchTab("studio");
  run();
  showToast(`${generated.name} is ready to play.`);
}

function downloadProject(): void {
  const meta = parseMeta(editor.value);
  const project = createProject(editor.value, meta, genGenre?.value || "custom");
  const blob = new Blob([serializeProject(project)], { type: "application/json" });
  const link = document.createElement("a");
  link.download = `${project.title || "untitled"}${PROJECT_EXTENSION}`;
  link.href = URL.createObjectURL(blob);
  link.click();
  URL.revokeObjectURL(link.href);
  showToast("Project bundle exported.");
}

function openProjectFile(file: File): void {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const project = parseProject(String(reader.result));
      editor.value = project.cartridge.source;
      switchTab("studio");
      run();
      showToast(`Opened ${project.title}.`);
    } catch (error) {
      showToast((error as Error).message, true);
    }
  };
  reader.readAsText(file);
}

function synthesizeCartridge(): void {
  const promptText = aiPromptInput?.value.trim() || "";
  const genre = (genGenre?.value || "random") as any;

  let gen;

  if (promptText.length > 5) {
    // Use NLP prompt distillation to analyze the English description
    const distilled = distillPrompt(promptText);
    const promptTitle = aiPromptInput?.value.trim().split(/\s+/).slice(0, 3).join(" ").toLowerCase().replace(/[^a-z0-9 ]/g, "").split(" ").join("-") || undefined;
    gen = CartridgeGenerator.generate({
      genre: distilled.genre,
      title: promptTitle || distilled.title.toLowerCase().replace(/\s+/g, "-"),
      author: isPro ? "pro-creator" : "synth-ai",
    });
    // Show what the NLP distilled
    const description = describeDistillation(distilled);
    showToast(`⚡ NLP: ${description}`);
  } else {
    // No prompt — use the genre selector directly
    const promptTitle = genre !== "random" ? genre : undefined;
    gen = CartridgeGenerator.generate({ genre, title: promptTitle, author: isPro ? "pro-creator" : "synth-ai" });
    showToast(`⚡ Synthesized ${gen.name} [${genre}]!`);
  }

  editor.value = gen.source;
  switchTab("studio");
  run();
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
    proBadgeEl.textContent = isPro ? "CREATOR" : "COMMUNITY";
    proBadgeEl.className = isPro ? "bw-badge-pro" : "bw-badge-community";
  }
}

// ── Gallery & Library Tab ─────────────────────────────────────────

function renderLibraryTab(): void {
  const existing = libraryTabEl.querySelector(".bw-gallery-wrap");
  if (existing) return;

  const wrap = document.createElement("div");
  wrap.className = "bw-gallery-wrap";

  const intro = libraryTabEl.querySelector(".bw-view-intro");
  if (intro) {
    intro.after(wrap);
  } else {
    libraryTabEl.prepend(wrap);
  }

  // Move galleryContainer into the wrap
  wrap.appendChild(galleryContainer);
}

// ── Publishing Flow ───────────────────────────────────────────────

function handlePublishToGallery(): void {
  const source = editor.value.trim();
  if (!source) {
    showToast("Load or write a cartridge first.", true);
    return;
  }

  // Prompt for metadata
  const title = prompt("Cartridge title:", "untitled");
  if (!title) return;

  const description = prompt("Short description:", "") || "";
  const tagsInput = prompt("Tags (comma-separated):", "") || "";
  const tags = tagsInput.split(",").map((t) => t.trim()).filter(Boolean);
  const author = prompt("Author name:", "creator") || "creator";

  // Capture thumbnail from canvas
  const thumbnail = captureThumbnail();

  const result = publishCartridge({ title, author, description, tags, source, thumbnail });

  showToast(`Published! Play link: ${result.playLink}`);

  // Copy link
  navigator.clipboard.writeText(`${window.location.origin}${result.playLink}`).then(() => {
    showToast("Play link copied to clipboard! 🔗");
  }).catch(() => {});
}

function showPublishPrompt(): void {
  setTimeout(() => {
    if (confirm("Publish this cartridge to the public gallery?")) {
      handlePublishToGallery();
    }
  }, 1500);
}

function captureThumbnail(): string {
  try {
    const screen = document.getElementById("screen") as HTMLCanvasElement;
    if (screen) {
      const thumb = document.createElement("canvas");
      thumb.width = 128;
      thumb.height = 128;
      const ctx = thumb.getContext("2d")!;
      ctx.drawImage(screen, 0, 0, 128, 128);
      return thumb.toDataURL("image/png");
    }
  } catch { /* ignore */ }
  return "";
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
    const plan = urlParams.get("plan");
    if (plan === "pro") {
      isPro = true;
      localStorage.setItem("bitweaver_pro", "true");
      updateProStatus();
      showToast("🎉 Creator Pass activated! Unlimited AI generation unlocked.");
    } else {
      showToast("🎉 Purchase successful! Cartridge unlocked.");
    }
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

function checkPlayLinkRoute(): void {
  const path = window.location.pathname;
  const match = path.match(/^\/p\/([a-z0-9]{8})$/);
  if (match) {
    inPlayLinkMode = true;
    playLinkId = match[1];
    hideMainUI();
    renderPlayLink(playLinkId, document.getElementById("app")!);
  }
}

function hideMainUI(): void {
  const header = document.querySelector(".bw-header") as HTMLElement;
  const main = document.querySelector(".bw-main") as HTMLElement;
  const footer = document.querySelector(".bw-footer") as HTMLElement;
  if (header) header.style.display = "none";
  if (main) main.style.display = "none";
  if (footer) footer.style.display = "none";
}

function setStatus(msg: string, cls: string): void {
  statusEl.textContent = msg;
  statusEl.className = "bw-status" + (cls ? ` ${cls}` : "");
}

// ── Bit Target Selector ───────────────────────────────────────────

let currentBitTarget = 12;

function setupBitTargetSelector(): void {
  // Find or create the bit target selector in the toolbar.
  let selector = document.getElementById("bit-target-select") as HTMLSelectElement | null;
  if (!selector) {
    const toolbar = document.querySelector("#tab-studio .bw-studio-toolbar");
    if (!toolbar) return;

    const wrap = document.createElement("div");
    wrap.className = "bw-bit-target-wrap";
    wrap.innerHTML = `<label for="bit-target-bit">Target:</label>`;

    selector = document.createElement("select");
    selector.id = "bit-target-select";

    for (const target of listBitTargets()) {
      const opt = document.createElement("option");
      opt.value = String(target.id);
      opt.textContent = `${target.label} (${target.width}×${target.height})`;
      selector.appendChild(opt);
    }

    wrap.appendChild(selector);

    // Insert after the save slot selector
    const saveSlot = toolbar.querySelector("#save-slot");
    if (saveSlot && saveSlot.parentElement) {
      saveSlot.parentElement.after(wrap);
    } else {
      toolbar.appendChild(wrap);
    }
  }

  selector.value = String(currentBitTarget);
  selector.addEventListener("change", () => {
    currentBitTarget = parseInt(selector!.value, 10);
    // Update the kernel's default target
    (kernel as any).options = { ...(kernel as any).options, defaultBitTarget: currentBitTarget };
    // Reconfigure CRT
    if (crt) {
      crt.setFramebufferResolution(getBitTarget(currentBitTarget).width, getBitTarget(currentBitTarget).height);
    }
    showToast(`Bit target: ${getBitTarget(currentBitTarget).label}`);
  });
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

if (btnSave) btnSave.addEventListener("click", saveState);
if (btnLoad) btnLoad.addEventListener("click", loadState);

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
btnStartCreate.addEventListener("click", () => switchTab("synth"));
btnHomeOpen.addEventListener("click", () => projectFileInput.click());
btnSaveProject.addEventListener("click", downloadProject);
btnOpenProject.addEventListener("click", () => projectFileInput.click());
btnPublishProject.addEventListener("click", downloadProject);
btnPublishShare.addEventListener("click", shareCartridge);

projectFileInput.addEventListener("change", () => {
  const file = projectFileInput.files?.[0];
  if (file) openProjectFile(file);
  projectFileInput.value = "";
});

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
    if (tab) {
      switchTab(tab);
      if (tab === "market") {
        renderLibraryTab();
      }
    }
  });
});

// Wire publish-to-gallery button
if (btnPublishGallery) {
  btnPublishGallery.addEventListener("click", handlePublishToGallery);
}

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

btnControls.addEventListener("click", () => {
  showControls = !showControls;
  controlsOverlay.classList.toggle("bw-controls-hidden", !showControls);
  btnControls.classList.toggle("bw-btn-active", showControls);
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

window.addEventListener("keydown", (e) => {
  if (e.key === "F5") {
    e.preventDefault();
    saveState();
  } else if (e.key === "F9") {
    e.preventDefault();
    loadState();
  }
});

// ── Boot ──────────────────────────────────────────────────────────

init();
