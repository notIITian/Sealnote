/**
 * Interactive real-paper stationery background canvas engine, front-facing 3D envelope
 * controller, particle bursts, scratch-off foil, spring-lerped card parallax & shake detector.
 */

const MOODS = {
  rose: {
    label: "Cotton Cream",
    paperBase: "#f6f0e4",
    paperLight: "#fcf9f2",
    paperShade: "#e8ddcb",
    deskOuter: "#ddd2c0",
    deskEdge: "#cbbda6",
    fiberLight: "rgba(255, 253, 248, 0.52)",
    fiberDark: "rgba(138, 114, 88, 0.16)",
    fleckColor: "rgba(116, 90, 62, 0.24)",
    bgTop: "#f9f5ec",
    bgMid: "#f3ece0",
    bgVoid: "#ddd2c0",
    ink: "#261d18",
    textSecondary: "#54463d",
    muted: "#7b6b5f",
    surface: "rgba(255, 252, 246, 0.72)",
    surfaceStrong: "rgba(255, 252, 246, 0.88)",
    border: "rgba(64, 46, 32, 0.15)",
    borderStrong: "rgba(64, 46, 32, 0.28)",
    accent: "#9e2a3b",
    accentSecondary: "#b86b52",
    accentTertiary: "#c99a4e",
    accentDark: "#7a1d2b",
    shadowGlow: "0 18px 42px rgba(72, 52, 34, 0.14), 0 4px 12px rgba(72, 52, 34, 0.08)",
    envLiningA: "#7b2636",
    envLiningB: "#43121c",
    envSideL1: "#e5d5bc",
    envSideL2: "#cbb494",
    envSideR1: "#e1d0b5",
    envSideR2: "#c6ae8d",
    envBot1: "#eadbc4",
    envBot2: "#d2bc9c",
    envFlap1: "#f0e3cf",
    envFlap2: "#d6c1a2",
    envFlapIn1: "#8f3142",
    envFlapIn2: "#4d1722",
    envCore: "#bda686",
    clouds: [
      [158, 42, 59],
      [184, 107, 82],
      [201, 154, 78],
      [122, 29, 43]
    ]
  },
  violet: {
    label: "Aged Parchment",
    paperBase: "#ecdec3",
    paperLight: "#f5ebd5",
    paperShade: "#dbc7a4",
    deskOuter: "#cbbba0",
    deskEdge: "#b8a484",
    fiberLight: "rgba(255, 248, 232, 0.44)",
    fiberDark: "rgba(120, 88, 52, 0.2)",
    fleckColor: "rgba(96, 68, 38, 0.3)",
    bgTop: "#f1e5cd",
    bgMid: "#e8d8ba",
    bgVoid: "#cbbba0",
    ink: "#2a1e13",
    textSecondary: "#574432",
    muted: "#7d6852",
    surface: "rgba(250, 242, 226, 0.72)",
    surfaceStrong: "rgba(250, 242, 226, 0.88)",
    border: "rgba(74, 52, 30, 0.17)",
    borderStrong: "rgba(74, 52, 30, 0.3)",
    accent: "#7a334a",
    accentSecondary: "#9b6e3f",
    accentTertiary: "#b88940",
    accentDark: "#5c2236",
    shadowGlow: "0 18px 42px rgba(68, 46, 24, 0.16), 0 4px 12px rgba(68, 46, 24, 0.1)",
    envLiningA: "#6b2e43",
    envLiningB: "#3a1622",
    envSideL1: "#d8c2a0",
    envSideL2: "#bba079",
    envSideR1: "#d3bc98",
    envSideR2: "#b69b74",
    envBot1: "#dec9a8",
    envBot2: "#c2a880",
    envFlap1: "#e6d3b5",
    envFlap2: "#c8ae86",
    envFlapIn1: "#7f3850",
    envFlapIn2: "#441a28",
    envCore: "#aa8f68",
    clouds: [
      [122, 51, 74],
      [155, 110, 63],
      [184, 137, 64],
      [92, 34, 54]
    ]
  },
  cyan: {
    label: "Mist Linen",
    paperBase: "#edf1f3",
    paperLight: "#f7f9fa",
    paperShade: "#dde4e8",
    deskOuter: "#ced6dc",
    deskEdge: "#b8c3cb",
    fiberLight: "rgba(255, 255, 255, 0.6)",
    fiberDark: "rgba(86, 106, 122, 0.14)",
    fleckColor: "rgba(72, 92, 108, 0.22)",
    bgTop: "#f3f6f8",
    bgMid: "#e9eff2",
    bgVoid: "#ced6dc",
    ink: "#1c2630",
    textSecondary: "#455463",
    muted: "#6b7a88",
    surface: "rgba(250, 252, 253, 0.76)",
    surfaceStrong: "rgba(250, 252, 253, 0.9)",
    border: "rgba(38, 56, 72, 0.14)",
    borderStrong: "rgba(38, 56, 72, 0.26)",
    accent: "#2b5e6f",
    accentSecondary: "#4e7f8e",
    accentTertiary: "#9c8256",
    accentDark: "#1d4552",
    shadowGlow: "0 18px 42px rgba(28, 44, 58, 0.12), 0 4px 12px rgba(28, 44, 58, 0.07)",
    envLiningA: "#2b5362",
    envLiningB: "#172f38",
    envSideL1: "#d5dfe4",
    envSideL2: "#b7c6ce",
    envSideR1: "#d0dbe0",
    envSideR2: "#b2c2ca",
    envBot1: "#dce4e8",
    envBot2: "#bfcdd4",
    envFlap1: "#e4ebee",
    envFlap2: "#c4d2d9",
    envFlapIn1: "#336273",
    envFlapIn2: "#1a3540",
    envCore: "#a5b6bf",
    clouds: [
      [43, 94, 111],
      [78, 127, 142],
      [156, 130, 86],
      [29, 69, 82]
    ]
  }
};

/**
 * Deterministic PRNG so paper fibers & flecks stay anchored across resizes.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a seamless 256×256 fine paper tooth / micro-grain tile.
 */
function createGrainTile() {
  const tile = document.createElement("canvas");
  tile.width = 256;
  tile.height = 256;
  const gctx = tile.getContext("2d");
  if (!gctx) return tile;

  const img = gctx.createImageData(256, 256);
  const data = img.data;
  const rng = mulberry32(20261231);

  for (let i = 0; i < data.length; i += 4) {
    const n = rng();
    if (n > 0.52) {
      // Bright microscopic paper crest
      data[i] = 255;
      data[i + 1] = 252;
      data[i + 2] = 244;
      data[i + 3] = Math.floor((n - 0.52) * 58);
    } else {
      // Subtle warm fiber valley
      data[i] = 92;
      data[i + 1] = 74;
      data[i + 2] = 56;
      data[i + 3] = Math.floor((0.52 - n) * 34);
    }
  }
  gctx.putImageData(img, 0, 0);
  return tile;
}

/**
 * GPU-friendly 60fps realistic handmade cotton paper sheet canvas engine.
 * Keeps the createCosmosEngine export name so public/app.js stays untouched.
 */
export function createCosmosEngine(canvas) {
  const ctx = canvas ? canvas.getContext("2d") : null;
  let reducedMotion = false;
  try {
    reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    reducedMotion = false;
  }

  let activeMoodKey = "rose";
  try {
    const saved = localStorage.getItem("sealnote_mood_v1");
    if (saved && MOODS[saved]) activeMoodKey = saved;
  } catch { /* ignore storage restrictions */ }

  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false };
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Offscreen cached paper sheet buffer (rebuilt only on resize or stock change)
  const grainTile = createGrainTile();
  const paperBuffer = document.createElement("canvas");
  const pctx = paperBuffer.getContext("2d");
  const burstParticles = [];
  let lastFrameTime = performance.now();
  let rafId = null;

  /**
   * Traces a gently deckled (hand-cut organic) rectangle for the real paper sheet.
   */
  function traceDeckleSheet(c, x, y, w, h, seed) {
    const rng = mulberry32(seed);
    const step = 28;
    const wobble = 1.15;

    c.beginPath();
    c.moveTo(x + (rng() - 0.5) * wobble, y + (rng() - 0.5) * wobble);

    // Top edge
    for (let px = x + step; px < x + w; px += step) {
      c.lineTo(px, y + (rng() - 0.5) * wobble);
    }
    c.lineTo(x + w, y + (rng() - 0.5) * wobble);

    // Right edge
    for (let py = y + step; py < y + h; py += step) {
      c.lineTo(x + w + (rng() - 0.5) * wobble, py);
    }
    c.lineTo(x + w, y + h);

    // Bottom edge
    for (let px = x + w - step; px > x; px -= step) {
      c.lineTo(px, y + h + (rng() - 0.5) * wobble);
    }
    c.lineTo(x, y + h);

    // Left edge
    for (let py = y + h - step; py > y; py -= step) {
      c.lineTo(x + (rng() - 0.5) * wobble, py);
    }
    c.closePath();
  }

  /**
   * Pre-renders the physical sheet of paper (desk mat, shadows, grain, laid lines,
   * tri-fold creases, cotton fibers, botanical flecks, perimeter aging & thickness bevel).
   */
  function buildPaperBuffer() {
    if (!pctx) return;
    const mood = MOODS[activeMoodKey] || MOODS.rose;
    paperBuffer.width = Math.max(1, Math.floor(viewW * dpr));
    paperBuffer.height = Math.max(1, Math.floor(viewH * dpr));
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rng = mulberry32(activeMoodKey === "rose" ? 104729 : activeMoodKey === "violet" ? 224737 : 350377);

    // 1. Soft matte desk backdrop surrounding the paper edges
    const deskGrad = pctx.createLinearGradient(0, 0, viewW, viewH);
    deskGrad.addColorStop(0, mood.deskOuter);
    deskGrad.addColorStop(1, mood.deskEdge);
    pctx.fillStyle = deskGrad;
    pctx.fillRect(0, 0, viewW, viewH);

    // Subtle desk wood/linen horizontal grain lines
    pctx.save();
    pctx.strokeStyle = "rgba(60, 44, 30, 0.04)";
    pctx.lineWidth = 1;
    for (let gy = 0; gy < viewH; gy += 6) {
      pctx.beginPath();
      pctx.moveTo(0, gy + (rng() - 0.5) * 1.4);
      pctx.lineTo(viewW, gy + (rng() - 0.5) * 1.4);
      pctx.stroke();
    }
    pctx.restore();

    // Responsive sheet inset so the real paper border is visible on every viewport
    const padX = viewW >= 900 ? Math.min(34, Math.max(18, viewW * 0.024)) : viewW >= 540 ? 14 : 7;
    const padY = viewH >= 700 ? Math.min(24, Math.max(12, viewH * 0.018)) : 7;
    const sx = padX;
    const sy = padY;
    const sw = Math.max(40, viewW - padX * 2);
    const sh = Math.max(40, viewH - padY * 2);

    // 2. Multi-layer physical drop shadows beneath the sheet
    const shadowLayers = [
      { blur: 28, ox: 0, oy: 12, color: "rgba(44, 30, 18, 0.16)" },
      { blur: 10, ox: 0, oy: 4, color: "rgba(44, 30, 18, 0.12)" },
      { blur: 3, ox: 1, oy: 1.5, color: "rgba(44, 30, 18, 0.18)" }
    ];
    for (const sl of shadowLayers) {
      pctx.save();
      traceDeckleSheet(pctx, sx, sy, sw, sh, 919);
      pctx.shadowColor = sl.color;
      pctx.shadowBlur = sl.blur;
      pctx.shadowOffsetX = sl.ox;
      pctx.shadowOffsetY = sl.oy;
      pctx.fillStyle = mood.paperBase;
      pctx.fill();
      pctx.restore();
    }

    // 3. Clip inside the deckled sheet and paint realistic cotton paper layers
    pctx.save();
    traceDeckleSheet(pctx, sx, sy, sw, sh, 919);
    pctx.clip();

    // Base directional warm-lit paper tone
    const baseGrad = pctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
    baseGrad.addColorStop(0, mood.paperLight);
    baseGrad.addColorStop(0.52, mood.paperBase);
    baseGrad.addColorStop(1, mood.paperShade);
    pctx.fillStyle = baseGrad;
    pctx.fillRect(sx, sy, sw, sh);

    // Subtle organic pulp mottling washes (mimics uneven handmade sheet thickness)
    const blotchCount = Math.min(26, Math.max(14, Math.floor((sw * sh) / 52000)));
    for (let i = 0; i < blotchCount; i++) {
      const bx = sx + rng() * sw;
      const by = sy + rng() * sh;
      const br = 90 + rng() * Math.max(sw, sh) * 0.24;
      const bright = rng() > 0.45;
      const bGrad = pctx.createRadialGradient(bx, by, 0, bx, by, br);
      bGrad.addColorStop(0, bright ? "rgba(255, 253, 248, 0.14)" : "rgba(130, 102, 72, 0.055)");
      bGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      pctx.fillStyle = bGrad;
      pctx.beginPath();
      pctx.arc(bx, by, br, 0, Math.PI * 2);
      pctx.fill();
    }

    // Fine laid-paper wire & chain lines (subtle stationery authenticity)
    pctx.strokeStyle = "rgba(104, 84, 62, 0.026)";
    pctx.lineWidth = 0.8;
    for (let ly = sy; ly < sy + sh; ly += 4.5) {
      pctx.beginPath();
      pctx.moveTo(sx, ly);
      pctx.lineTo(sx + sw, ly);
      pctx.stroke();
    }
    pctx.strokeStyle = "rgba(104, 84, 62, 0.032)";
    for (let lx = sx + 26; lx < sx + sw; lx += 30) {
      pctx.beginPath();
      pctx.moveTo(lx, sy);
      pctx.lineTo(lx, sy + sh);
      pctx.stroke();
    }

    // Seamless micro-tooth grain pattern
    const pattern = pctx.createPattern(grainTile, "repeat");
    if (pattern) {
      pctx.fillStyle = pattern;
      pctx.fillRect(sx, sy, sw, sh);
    }

    // Realistic soft tri-fold letter creases (like a note freshly unfolded from an envelope)
    const creases = [
      { y: sy + sh * 0.335, tilt: (rng() - 0.5) * 4, depth: 0.068 },
      { y: sy + sh * 0.668, tilt: (rng() - 0.5) * 4, depth: 0.056 }
    ];
    for (const cr of creases) {
      // Soft valley shadow above the crease line
      const shAbove = pctx.createLinearGradient(0, cr.y - 26, 0, cr.y + 1);
      shAbove.addColorStop(0, "rgba(80, 60, 40, 0)");
      shAbove.addColorStop(1, `rgba(80, 60, 40, ${cr.depth})`);
      pctx.fillStyle = shAbove;
      pctx.fillRect(sx, cr.y - 26, sw, 27);

      // Faint lit ridge highlight immediately below the crease
      const hiBelow = pctx.createLinearGradient(0, cr.y, 0, cr.y + 14);
      hiBelow.addColorStop(0, "rgba(255, 253, 248, 0.52)");
      hiBelow.addColorStop(1, "rgba(255, 253, 248, 0)");
      pctx.fillStyle = hiBelow;
      pctx.fillRect(sx, cr.y, sw, 14);

      // Crisp ultra-thin physical fold line
      pctx.strokeStyle = `rgba(92, 70, 48, ${(cr.depth * 1.15).toFixed(3)})`;
      pctx.lineWidth = 0.85;
      pctx.beginPath();
      pctx.moveTo(sx, cr.y + cr.tilt * 0.5);
      pctx.bezierCurveTo(
        sx + sw * 0.35, cr.y + (rng() - 0.5) * 2.2,
        sx + sw * 0.68, cr.y + (rng() - 0.5) * 2.2,
        sx + sw, cr.y - cr.tilt * 0.5
      );
      pctx.stroke();
    }

    // Two subtle corner handling curves (very delicate organic wave)
    const waves = [
      { x0: sx + sw * 0.04, y0: sy + sh * 0.14, x1: sx + sw * 0.22, y1: sy + sh * 0.02 },
      { x0: sx + sw * 0.82, y0: sy + sh * 0.98, x1: sx + sw * 0.97, y1: sy + sh * 0.82 }
    ];
    for (const wv of waves) {
      pctx.strokeStyle = "rgba(96, 74, 52, 0.036)";
      pctx.lineWidth = 10;
      pctx.lineCap = "round";
      pctx.beginPath();
      pctx.moveTo(wv.x0, wv.y0);
      pctx.quadraticCurveTo((wv.x0 + wv.x1) * 0.5 + 14, (wv.y0 + wv.y1) * 0.5 - 8, wv.x1, wv.y1);
      pctx.stroke();
    }

    // Delicate microscopic cellulose cotton fibers
    const fiberCount = Math.min(2200, Math.max(850, Math.floor((sw * sh) / 560)));
    pctx.lineCap = "round";
    for (let i = 0; i < fiberCount; i++) {
      const fx = sx + rng() * sw;
      const fy = sy + rng() * sh;
      const len = 3 + rng() * 19;
      const ang = rng() * Math.PI * 2;
      const bend = (rng() - 0.5) * 6;
      const ex = fx + Math.cos(ang) * len;
      const ey = fy + Math.sin(ang) * len;
      const cx = (fx + ex) * 0.5 - Math.sin(ang) * bend;
      const cy = (fy + ey) * 0.5 + Math.cos(ang) * bend;

      pctx.strokeStyle = rng() > 0.48 ? mood.fiberLight : mood.fiberDark;
      pctx.lineWidth = 0.35 + rng() * 0.65;
      pctx.beginPath();
      pctx.moveTo(fx, fy);
      pctx.quadraticCurveTo(cx, cy, ex, ey);
      pctx.stroke();
    }

    // Subtle organic cotton rag / botanical fleck inclusions
    const fleckCount = Math.min(280, Math.max(95, Math.floor((sw * sh) / 4800)));
    pctx.fillStyle = mood.fleckColor;
    for (let i = 0; i < fleckCount; i++) {
      const kx = sx + rng() * sw;
      const ky = sy + rng() * sh;
      const kr = 0.35 + rng() * 0.95;
      pctx.beginPath();
      pctx.ellipse(kx, ky, kr, kr * (0.55 + rng() * 0.7), rng() * Math.PI, 0, Math.PI * 2);
      pctx.fill();
    }

    // Subtle warm edge aging / inner vignette around the sheet perimeter
    const edgeGrad = pctx.createRadialGradient(
      sx + sw * 0.5, sy + sh * 0.46, Math.min(sw, sh) * 0.25,
      sx + sw * 0.5, sy + sh * 0.5, Math.max(sw, sh) * 0.76
    );
    edgeGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    edgeGrad.addColorStop(0.75, "rgba(116, 86, 54, 0.03)");
    edgeGrad.addColorStop(1, "rgba(92, 66, 40, 0.14)");
    pctx.fillStyle = edgeGrad;
    pctx.fillRect(sx, sy, sw, sh);

    pctx.restore();

    // 4. Physical paper thickness bevel highlight (top-left lit, bottom-right shaded)
    pctx.save();
    traceDeckleSheet(pctx, sx, sy, sw, sh, 919);
    const bevelGrad = pctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
    bevelGrad.addColorStop(0, "rgba(255, 255, 255, 0.72)");
    bevelGrad.addColorStop(0.5, "rgba(255, 250, 240, 0.18)");
    bevelGrad.addColorStop(1, "rgba(86, 62, 40, 0.22)");
    pctx.strokeStyle = bevelGrad;
    pctx.lineWidth = 1.25;
    pctx.stroke();
    pctx.restore();
  }

  function resize() {
    if (!canvas || !ctx) return;
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(viewW * dpr));
    canvas.height = Math.max(1, Math.floor(viewH * dpr));
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildPaperBuffer();
  }

  function applyMoodCSS(key) {
    const m = MOODS[key] || MOODS.rose;
    const root = document.documentElement;
    root.style.setProperty("--bg-top", m.bgTop);
    root.style.setProperty("--bg-mid", m.bgMid);
    root.style.setProperty("--bg-void", m.bgVoid);
    root.style.setProperty("--ink", m.ink);
    root.style.setProperty("--text-secondary", m.textSecondary);
    root.style.setProperty("--muted", m.muted);
    root.style.setProperty("--surface", m.surface);
    root.style.setProperty("--surface-strong", m.surfaceStrong);
    root.style.setProperty("--border", m.border);
    root.style.setProperty("--border-strong", m.borderStrong);
    root.style.setProperty("--accent", m.accent);
    root.style.setProperty("--accent-secondary", m.accentSecondary);
    root.style.setProperty("--accent-tertiary", m.accentTertiary);
    root.style.setProperty("--accent-dark", m.accentDark);
    root.style.setProperty("--shadow-glow", m.shadowGlow);

    // Sync matching cardstock envelope SVG colors
    root.style.setProperty("--env-lining-a", m.envLiningA);
    root.style.setProperty("--env-lining-b", m.envLiningB);
    root.style.setProperty("--env-side-l1", m.envSideL1);
    root.style.setProperty("--env-side-l2", m.envSideL2);
    root.style.setProperty("--env-side-r1", m.envSideR1);
    root.style.setProperty("--env-side-r2", m.envSideR2);
    root.style.setProperty("--env-bot-1", m.envBot1);
    root.style.setProperty("--env-bot-2", m.envBot2);
    root.style.setProperty("--env-flap-1", m.envFlap1);
    root.style.setProperty("--env-flap-2", m.envFlap2);
    root.style.setProperty("--env-flap-in1", m.envFlapIn1);
    root.style.setProperty("--env-flap-in2", m.envFlapIn2);
    root.style.setProperty("--env-core", m.envCore);
  }

  function setMood(key) {
    if (!MOODS[key]) return;
    activeMoodKey = key;
    applyMoodCSS(key);
    buildPaperBuffer();
    try {
      localStorage.setItem("sealnote_mood_v1", key);
    } catch { /* ignore storage restrictions */ }
  }

  function setReducedMotion(flag) {
    reducedMotion = Boolean(flag);
    document.body.classList.toggle("reduced-motion", reducedMotion);
  }

  /**
   * Emits soft botanical / gold-leaf dust specks when tapping open paper or unsealing.
   */
  function burst(originX, originY, count = 34) {
    if (reducedMotion) return;
    const m = MOODS[activeMoodKey] || MOODS.rose;
    const palette = m.clouds.map((c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`);
    palette.push("#c9a24b", "#fffaf0");

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 55 + Math.random() * 190;
      burstParticles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 25,
        radius: 1.8 + Math.random() * 2.8,
        alpha: 0.9,
        decay: 0.72 + Math.random() * 0.55,
        color: palette[Math.floor(Math.random() * palette.length)]
      });
    }
  }

  function draw(timestamp) {
    if (!ctx) return;
    const now = typeof timestamp === "number" ? timestamp : performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    pointer.x += (pointer.targetX - pointer.x) * 0.06;
    pointer.y += (pointer.targetY - pointer.y) * 0.06;

    // 1. Blit pre-rendered physical paper sheet buffer
    ctx.drawImage(paperBuffer, 0, 0, viewW, viewH);

    // 2. Soft interactive directional sunlight sheen responding to pointer tilt
    const lx = viewW * (0.38 + pointer.x * 0.14);
    const ly = viewH * (0.28 + pointer.y * 0.12);
    const lightGrad = ctx.createRadialGradient(lx, ly, 0, lx, ly, Math.max(viewW, viewH) * 0.65);
    lightGrad.addColorStop(0, "rgba(255, 252, 244, 0.22)");
    lightGrad.addColorStop(0.55, "rgba(255, 250, 238, 0.05)");
    lightGrad.addColorStop(1, "rgba(90, 68, 44, 0.03)");
    ctx.fillStyle = lightGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // 3. Very subtle drifting window / leaf sunlight dapples in upper corner
    if (!reducedMotion) {
      const sway = Math.sin(now * 0.00038) * 18;
      const swayY = Math.cos(now * 0.00028) * 12;
      ctx.save();
      ctx.fillStyle = "rgba(86, 66, 42, 0.028)";
      ctx.beginPath();
      ctx.ellipse(viewW * 0.88 + sway, viewH * 0.14 + swayY, viewW * 0.22, viewH * 0.09, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(viewW * 0.12 - sway * 0.7, viewH * 0.88 - swayY * 0.6, viewW * 0.18, viewH * 0.07, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Interactive gold-dust / wax-confetti burst particles on empty paper tap
    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const p = burstParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
      p.vx *= Math.pow(0.16, dt);
      p.alpha -= p.decay * dt;
      if (p.alpha <= 0) {
        burstParticles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(draw);
  }

  function updatePointer(clientX, clientY) {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    pointer.targetX = Math.max(-1, Math.min(1, (clientX / w) * 2 - 1));
    pointer.targetY = Math.max(-1, Math.min(1, (clientY / h) * 2 - 1));
    pointer.active = true;
  }

  const onMouseMove = (e) => updatePointer(e.clientX, e.clientY);
  const onLeave = () => { pointer.active = false; pointer.targetX = 0; pointer.targetY = 0; };
  const onTouch = (e) => { if (e.touches && e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY); };
  const onPaperClick = (e) => {
    const t = e.target;
    if (
      t && t.closest &&
      t.closest("button, a, input, textarea, select, label, video, audio, .card-panel, .modal-card, .env-3d-object, .greeting-surface, .controls-dock")
    ) {
      return;
    }
    burst(e.clientX, e.clientY, 16);
  };

  applyMoodCSS(activeMoodKey);
  setReducedMotion(reducedMotion);
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", onMouseMove, { passive: true });
  window.addEventListener("mouseleave", onLeave);
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  window.addEventListener("touchend", onLeave);
  document.addEventListener("click", onPaperClick);
  rafId = requestAnimationFrame(draw);

  return {
    setMood,
    getMood: () => activeMoodKey,
    setReducedMotion,
    getReducedMotion: () => reducedMotion,
    burst,
    getPointer: () => pointer,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", onLeave);
      document.removeEventListener("click", onPaperClick);
    }
  };
}

/**
 * Reusable front-facing 3D stationery envelope (bounded sway, zero backside flip, click/tap only).
 * Supports locked mode on Home (padlock click opens 12-digit code entry) and open mode post-unlock.
 */
export function create3DEnvelope({
  objectEl,
  zoneEl,
  sealEl,
  innerCardEl = null,
  ctaEl = null,
  sheenEl = null,
  unsealBtn = null,
  readBtn = null,
  spinBtn = null,
  cosmos = null,
  onOpen = null,
  onCtaClick = null,
  locked = false,
  onLockedClick = null,
  initialAutoSpin = true
}) {
  let autoSpin = initialAutoSpin;
  let hovering = false;
  let isOpen = false;
  let isClosing = false;
  let animTimer = null;
  let swayPhase = 0;
  let lastTime = performance.now();
  let rafId = null;
  let destroyed = false;
  const pose = { rx: 10, ry: -10, bob: 0 };

  function syncUI() {
    const reduced = cosmos ? cosmos.getReducedMotion() : false;
    if (zoneEl) zoneEl.classList.toggle("is-open", !locked && isOpen);
    if (unsealBtn) unsealBtn.textContent = isOpen ? "Reseal Envelope" : "Tap Seal to Unseal";
    if (readBtn) readBtn.classList.toggle("is-hidden", locked || !isOpen);
    if (spinBtn) {
      const spinActive = autoSpin && !reduced && !isOpen && !isClosing;
      spinBtn.textContent = spinActive ? "3D Motion: On" : "3D Motion: Off";
      spinBtn.setAttribute("aria-pressed", String(autoSpin));
    }
    if (innerCardEl) innerCardEl.setAttribute("tabindex", !locked && isOpen ? "0" : "-1");
    if (objectEl) {
      objectEl.classList.toggle("is-locked", locked);
      objectEl.setAttribute(
        "aria-label",
        locked
          ? "Sealed envelope — enter a 12-digit code to open"
          : isOpen
            ? "Open envelope with greeting card"
            : "Tap to unseal the 3D envelope"
      );
    }
  }

  function open() {
    if (locked) {
      if (typeof onLockedClick === "function") onLockedClick();
      return;
    }
    if (!objectEl || isOpen) return;
    clearTimeout(animTimer);
    isClosing = false;
    isOpen = true;
    objectEl.classList.remove("is-closing");
    void objectEl.offsetWidth;
    objectEl.classList.add("is-open");
    syncUI();

    if (typeof onOpen === "function") onOpen();

    const target = sealEl || objectEl;
    const rect = target.getBoundingClientRect();
    if (cosmos) cosmos.burst(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 42);
  }

  function reseal() {
    if (locked) return;
    if (!objectEl || (!isOpen && !isClosing)) return;
    clearTimeout(animTimer);
    const reduced = cosmos ? cosmos.getReducedMotion() : false;
    isOpen = false;
    isClosing = true;
    objectEl.classList.remove("is-open");
    void objectEl.offsetWidth;
    objectEl.classList.add("is-closing");
    syncUI();

    animTimer = setTimeout(() => {
      isClosing = false;
      if (objectEl) objectEl.classList.remove("is-closing");
      syncUI();
    }, reduced ? 120 : 1420);
  }

  function resetInstant() {
    clearTimeout(animTimer);
    isOpen = false;
    isClosing = false;
    if (objectEl) objectEl.classList.remove("is-open", "is-closing");
    pose.rx = 10;
    pose.ry = -10;
    pose.bob = 0;
    syncUI();
  }

  function toggle() {
    if (locked) {
      if (typeof onLockedClick === "function") onLockedClick();
      return;
    }
    if (isOpen) reseal();
    else open();
  }

  function tick(timestamp) {
    if (destroyed) return;
    const now = typeof timestamp === "number" ? timestamp : performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (objectEl && objectEl.offsetParent !== null) {
      const reduced = cosmos ? cosmos.getReducedMotion() : false;
      const pointer = cosmos ? cosmos.getPointer() : { x: 0, y: 0, active: false };

      if (reduced) {
        const restBob = isOpen ? 26 : 0;
        objectEl.style.transform = `translate3d(0px, ${restBob}px, 0px) rotateX(6deg) rotateY(0deg)`;
      } else {
        const shouldSway = autoSpin && !hovering && !isOpen && !isClosing;
        let targetRy = 0;
        let targetRx = 9;
        let targetBob = 0;

        if (shouldSway) {
          swayPhase += dt * 0.9;
          targetRy = Math.sin(swayPhase) * 26;
          targetRx = 11 + Math.cos(swayPhase * 0.72) * 5.5;
          targetBob = Math.sin(swayPhase * 1.35) * 6;
        } else if (isOpen) {
          targetRy = pointer.active ? pointer.x * 10 : Math.sin(now * 0.00085) * 3.5;
          targetRx = 6 + (pointer.active ? -pointer.y * 6 : Math.cos(now * 0.0007) * 2);
          targetBob = 26 + Math.sin(now * 0.0012) * 3;
        } else if (isClosing) {
          targetRy = 0;
          targetRx = 8;
          targetBob = 10;
        } else {
          targetRy = pointer.active ? pointer.x * 26 : 0;
          targetRx = 9 + (pointer.active ? -pointer.y * 13 : 0);
          targetBob = Math.sin(now * 0.0015) * 4;
        }

        pose.ry += (targetRy - pose.ry) * 0.075;
        pose.rx += (targetRx - pose.rx) * 0.075;
        pose.bob += (targetBob - pose.bob) * 0.08;

        objectEl.style.transform =
          `translate3d(0px, ${pose.bob.toFixed(2)}px, 0px) rotateX(${pose.rx.toFixed(2)}deg) rotateY(${pose.ry.toFixed(2)}deg)`;

        if (sheenEl) {
          sheenEl.style.setProperty("--env-sheen-x", `${(50 + pose.ry * 1.1).toFixed(1)}%`);
          sheenEl.style.setProperty("--env-sheen-y", `${(38 - pose.rx * 1.4).toFixed(1)}%`);
        }
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  const onEnter = () => { hovering = true; };
  const onLeave = () => { hovering = false; };
  const onObjClick = () => { if (!isOpen) open(); };
  const onObjKey = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  };
  const onSealClick = (e) => {
    e.stopPropagation();
    open();
  };
  const onCardClick = (e) => {
    if (locked || !isOpen) return;
    e.stopPropagation();
    if (typeof onCtaClick === "function") onCtaClick();
  };
  const onCardKey = (e) => {
    if (locked || !isOpen) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      if (typeof onCtaClick === "function") onCtaClick();
    }
  };
  const onCta = (e) => {
    if (locked) return;
    e.stopPropagation();
    if (typeof onCtaClick === "function") onCtaClick();
  };
  const onRead = () => {
    if (!locked && typeof onCtaClick === "function") onCtaClick();
  };
  const onSpinToggle = () => {
    autoSpin = !autoSpin;
    if (autoSpin && isOpen) reseal();
    syncUI();
  };

  if (objectEl) {
    objectEl.addEventListener("mouseenter", onEnter);
    objectEl.addEventListener("mouseleave", onLeave);
    objectEl.addEventListener("click", onObjClick);
    objectEl.addEventListener("keydown", onObjKey);
  }
  if (sealEl) sealEl.addEventListener("click", onSealClick);
  if (innerCardEl) {
    innerCardEl.addEventListener("click", onCardClick);
    innerCardEl.addEventListener("keydown", onCardKey);
  }
  if (ctaEl) ctaEl.addEventListener("click", onCta);
  if (unsealBtn) unsealBtn.addEventListener("click", toggle);
  if (readBtn) readBtn.addEventListener("click", onRead);
  if (spinBtn) spinBtn.addEventListener("click", onSpinToggle);

  syncUI();
  rafId = requestAnimationFrame(tick);

  return {
    open,
    reseal,
    resetInstant,
    syncMotion: syncUI,
    destroy: () => {
      destroyed = true;
      clearTimeout(animTimer);
      cancelAnimationFrame(rafId);
      if (objectEl) {
        objectEl.removeEventListener("mouseenter", onEnter);
        objectEl.removeEventListener("mouseleave", onLeave);
        objectEl.removeEventListener("click", onObjClick);
        objectEl.removeEventListener("keydown", onObjKey);
      }
      if (sealEl) sealEl.removeEventListener("click", onSealClick);
      if (innerCardEl) {
        innerCardEl.removeEventListener("click", onCardClick);
        innerCardEl.removeEventListener("keydown", onCardKey);
      }
      if (ctaEl) ctaEl.removeEventListener("click", onCta);
      if (unsealBtn) unsealBtn.removeEventListener("click", toggle);
      if (readBtn) readBtn.removeEventListener("click", onRead);
      if (spinBtn) spinBtn.removeEventListener("click", onSpinToggle);
    }
  };
}

/**
 * Foreground celebration particle bursts (hearts, stars, confetti).
 */
export function createParticleSystem(canvas) {
  const ctx = canvas.getContext("2d");
  let particles = [];
  let rafId = null;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);

  const palettes = ["#9e2a3b", "#c99a4e", "#b86b52", "#6f8567", "#7a334a", "#2b5e6f"];

  function burst(x, y, count = 28, mode = "mixed") {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const speed = 2.6 + Math.random() * 5.8;
      const shapes =
        mode === "hearts"
          ? ["heart"]
          : mode === "sparkles"
            ? ["star"]
            : ["rect", "circle", "heart", "star"];
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.6,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        color: palettes[Math.floor(Math.random() * palettes.length)],
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        alpha: 1,
        life: 0,
        maxLife: 65 + Math.random() * 45
      });
    }
    if (!rafId) tick();
  }

  function drawHeart(c, s) {
    c.beginPath();
    c.moveTo(0, s * 0.35);
    c.bezierCurveTo(-s, -s * 0.35, -s * 0.5, -s, 0, -s * 0.35);
    c.bezierCurveTo(s * 0.5, -s, s, -s * 0.35, 0, s * 0.35);
    c.fill();
  }

  function drawStar(c, s) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? s * 0.75 : s * 0.3;
      const a = (i * Math.PI) / 4;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles = particles.filter((p) => {
      p.life++;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.vx *= 0.99;
      p.rot += p.vrot;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === "heart") drawHeart(ctx, p.size);
      else if (p.shape === "star") drawStar(ctx, p.size);
      else if (p.shape === "circle") {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
      }
      ctx.restore();
      return p.life < p.maxLife;
    });

    if (particles.length > 0) rafId = requestAnimationFrame(tick);
    else rafId = null;
  }

  return {
    burst,
    destroy: () => window.removeEventListener("resize", resize)
  };
}

/**
 * Interactive gold scratch-off foil layer. Calls onComplete() past 42% cleared.
 */
export function initScratchCard(canvas, onComplete) {
  const ctx = canvas.getContext("2d");
  const w = (canvas.width = canvas.offsetWidth || 320);
  const h = (canvas.height = canvas.offsetHeight || 220);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#B88930");
  grad.addColorStop(0.5, "#E9CE7A");
  grad.addColorStop(1, "#A67621");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(42, 33, 28, 0.72)";
  ctx.font = "600 17px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Scratch here to reveal", w / 2, h / 2 - 6);
  ctx.font = "400 13px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("Swipe your finger across the gold foil", w / 2, h / 2 + 18);

  let scratching = false;
  let done = false;
  let moveCount = 0;

  function scratchAt(clientX, clientY) {
    if (done) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * w;
    const y = ((clientY - rect.top) / rect.height) * h;

    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();

    moveCount++;
    if (moveCount % 12 === 0) checkProgress();
  }

  function checkProgress() {
    const img = ctx.getImageData(0, 0, w, h).data;
    let cleared = 0;
    const total = img.length / 4;
    for (let i = 3; i < img.length; i += 16) {
      if (img[i] < 128) cleared += 4;
    }
    if (cleared / total > 0.42) {
      done = true;
      canvas.style.transition = "opacity 0.45s ease";
      canvas.style.opacity = "0";
      setTimeout(() => {
        canvas.remove();
        onComplete();
      }, 460);
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    scratching = true;
    canvas.setPointerCapture(e.pointerId);
    scratchAt(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (scratching) scratchAt(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointerup", () => (scratching = false));
  canvas.addEventListener("pointercancel", () => (scratching = false));
}

/**
 * Smooth spring-lerped 3D parallax + dynamic sheen for the revealed greeting card.
 */
export function attachCardParallax(el) {
  let active = true;
  let targetRx = 0;
  let targetRy = 0;
  let currentRx = 0;
  let currentRy = 0;
  let rafId = null;

  function step() {
    if (!active) return;
    currentRx += (targetRx - currentRx) * 0.1;
    currentRy += (targetRy - currentRy) * 0.1;
    el.style.transform = `perspective(1100px) rotateX(${currentRx.toFixed(2)}deg) rotateY(${currentRy.toFixed(2)}deg)`;
    el.style.setProperty("--sheen-x", `${(50 + currentRy * 3.2).toFixed(1)}%`);
    el.style.setProperty("--sheen-y", `${(45 - currentRx * 3.4).toFixed(1)}%`);
    rafId = requestAnimationFrame(step);
  }

  const onMove = (e) => {
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / (rect.width || 1) - 0.5;
    const py = (e.clientY - rect.top) / (rect.height || 1) - 0.5;
    targetRx = -py * 7.5;
    targetRy = px * 7.5;
  };
  const onLeave = () => {
    targetRx = 0;
    targetRy = 0;
  };
  const onOrient = (e) => {
    if (e.beta == null || e.gamma == null) return;
    targetRx = -Math.max(-7, Math.min(7, (e.beta - 40) * 0.16));
    targetRy = Math.max(-7, Math.min(7, e.gamma * 0.18));
  };

  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerleave", onLeave);
  window.addEventListener("deviceorientation", onOrient);
  rafId = requestAnimationFrame(step);

  return () => {
    active = false;
    cancelAnimationFrame(rafId);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("deviceorientation", onOrient);
    el.style.transform = "";
  };
}

/**
 * Detects phone shake gestures for celebratory particle bursts.
 */
export function attachShakeBurst(onShake) {
  let last = { x: 0, y: 0, z: 0 };
  let lastTrigger = 0;

  const handler = (e) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    const delta =
      Math.abs(a.x - last.x) + Math.abs(a.y - last.y) + Math.abs(a.z - last.z);
    last = { x: a.x, y: a.y, z: a.z };
    if (delta > 28 && Date.now() - lastTrigger > 900) {
      lastTrigger = Date.now();
      onShake();
    }
  };
  window.addEventListener("devicemotion", handler);
  return () => window.removeEventListener("devicemotion", handler);
}
