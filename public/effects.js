/**
 * SealNote Interactive Effects:
 * - GPU-friendly Cosmic Nebula backdrop (moods: violet / rose / cyan)
 * - Procedural real cotton-paper texture generator (used ONLY on the receiving card)
 * - Floating canvas particle bursts (hearts, sparkles, confetti)
 * - Front-facing 3D envelope controller (no backside flip, no swipe gestures)
 * - Gold scratch-off foil reveal
 * - Pointer & device-orientation 3D tilt parallax
 * - Shake-to-celebrate listener
 */

const MOOD_PALETTES = {
  violet: {
    base: "#080514",
    clouds: [
      { x: 0.22, y: 0.22, r: 0.56, c: "rgba(139, 92, 246, 0.26)" },
      { x: 0.78, y: 0.28, r: 0.52, c: "rgba(236, 72, 153, 0.16)" },
      { x: 0.5, y: 0.82, r: 0.62, c: "rgba(99, 102, 241, 0.2)" }
    ],
    starTint: "#e9ddff"
  },
  rose: {
    base: "#120612",
    clouds: [
      { x: 0.24, y: 0.2, r: 0.56, c: "rgba(236, 72, 153, 0.28)" },
      { x: 0.78, y: 0.36, r: 0.52, c: "rgba(168, 85, 247, 0.2)" },
      { x: 0.48, y: 0.84, r: 0.62, c: "rgba(244, 63, 94, 0.18)" }
    ],
    starTint: "#ffe4f0"
  },
  cyan: {
    base: "#04101a",
    clouds: [
      { x: 0.24, y: 0.24, r: 0.56, c: "rgba(34, 211, 238, 0.24)" },
      { x: 0.78, y: 0.26, r: 0.54, c: "rgba(99, 102, 241, 0.2)" },
      { x: 0.52, y: 0.84, r: 0.6, c: "rgba(16, 185, 129, 0.16)" }
    ],
    starTint: "#dffaff"
  }
};

export function createCosmicBackdrop(canvas, { mood = "violet", motion = true } = {}) {
  const ctx = canvas.getContext("2d");
  let currentMood = MOOD_PALETTES[mood] ? mood : "violet";
  let motionEnabled = Boolean(motion);
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let stars = [];
  let meteors = [];
  let lastMeteor = 0;
  let targetPx = 0;
  let targetPy = 0;
  let px = 0;
  let py = 0;

  function buildStars() {
    const count = Math.min(280, Math.max(150, Math.round((width * height) / 4800)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.5 + Math.random() * 1.45,
      a: 0.28 + Math.random() * 0.68,
      twinkleSpeed: 0.6 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      depth: 0.2 + Math.random() * 0.8
    }));
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildStars();
    draw(performance.now());
  }

  function spawnMeteor(now) {
    lastMeteor = now;
    const startX = Math.random() * width * 0.85;
    const startY = Math.random() * height * 0.35;
    const angle = Math.PI * (0.18 + Math.random() * 0.1);
    const speed = 7 + Math.random() * 4;
    meteors.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      len: 70 + Math.random() * 65,
      life: 0,
      maxLife: 46 + Math.random() * 24
    });
  }

  function draw(now) {
    const palette = MOOD_PALETTES[currentMood] || MOOD_PALETTES.violet;
    const t = now * 0.00025;

    px += (targetPx - px) * 0.04;
    py += (targetPy - py) * 0.04;

    ctx.fillStyle = palette.base;
    ctx.fillRect(0, 0, width, height);

    const maxDim = Math.max(width, height);
    for (let i = 0; i < palette.clouds.length; i++) {
      const cl = palette.clouds[i];
      const driftX = motionEnabled ? Math.sin(t * (0.9 + i * 0.35) + i * 2) * 34 : 0;
      const driftY = motionEnabled ? Math.cos(t * (0.7 + i * 0.25) + i) * 26 : 0;
      const cx = cl.x * width + driftX + px * (14 + i * 8);
      const cy = cl.y * height + driftY + py * (14 + i * 8);
      const radius = cl.r * maxDim;

      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, cl.c);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.fillStyle = palette.starTint;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = motionEnabled
        ? 0.65 + 0.35 * Math.sin(now * 0.001 * s.twinkleSpeed + s.phase)
        : 0.85;
      const sx = (s.x + px * s.depth * 24 + width) % width;
      const sy = (s.y + py * s.depth * 24 + height) % height;
      ctx.globalAlpha = s.a * tw;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (motionEnabled) {
      if (now - lastMeteor > 5800 + Math.random() * 4200 && meteors.length < 1) {
        spawnMeteor(now);
      }
      meteors = meteors.filter((m) => {
        m.life++;
        m.x += m.vx;
        m.y += m.vy;
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.72;
        const mag = Math.hypot(m.vx, m.vy) || 1;
        const tx = m.x - (m.vx / mag) * m.len;
        const ty = m.y - (m.vy / mag) * m.len;

        const g = ctx.createLinearGradient(m.x, m.y, tx, ty);
        g.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        return m.life < m.maxLife;
      });
    } else {
      meteors = [];
    }
  }

  function loop(now) {
    draw(now);
    if (motionEnabled) rafId = requestAnimationFrame(loop);
    else rafId = null;
  }

  function onPointerMove(e) {
    if (!motionEnabled) return;
    targetPx = e.clientX / Math.max(1, width) - 0.5;
    targetPy = e.clientY / Math.max(1, height) - 0.5;
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  if (motionEnabled) rafId = requestAnimationFrame(loop);

  return {
    setMood(nextMood) {
      if (!MOOD_PALETTES[nextMood]) return;
      currentMood = nextMood;
      document.documentElement.setAttribute("data-mood", nextMood);
      if (!rafId) draw(performance.now());
    },
    setMotion(enabled) {
      motionEnabled = Boolean(enabled);
      if (motionEnabled && !rafId) {
        rafId = requestAnimationFrame(loop);
      } else if (!motionEnabled && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
        targetPx = 0;
        targetPy = 0;
        px = 0;
        py = 0;
        draw(performance.now());
      }
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
    }
  };
}

/**
 * Generates high-resolution seamless cotton paper textures once on an offscreen canvas
 * and stores them in CSS variables (--paper-grain-light / --paper-grain-dark).
 */
let cachedPaperUrls = null;

export function generatePaperTextureUrls() {
  if (cachedPaperUrls) return cachedPaperUrls;

  function buildTile(isDark) {
    const size = 380;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");

    ctx.clearRect(0, 0, size, size);

    // 1. Fine tooth grain (pixel noise)
    const img = ctx.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = Math.random();
      if (isDark) {
        const bright = n > 0.5 ? 255 : 195;
        d[i] = bright;
        d[i + 1] = bright;
        d[i + 2] = 255;
        d[i + 3] = Math.round(n > 0.72 ? (n - 0.72) * 85 : 0);
      } else {
        const dark = n < 0.45 ? 112 : 252;
        d[i] = dark;
        d[i + 1] = dark < 180 ? 86 : 246;
        d[i + 2] = dark < 180 ? 58 : 232;
        d[i + 3] = Math.round(Math.abs(n - 0.5) * 34);
      }
    }
    ctx.putImageData(img, 0, 0);

    // 2. Soft cloudy pulp variation
    for (let i = 0; i < 24; i++) {
      const rx = Math.random() * size;
      const ry = Math.random() * size;
      const rr = 34 + Math.random() * 56;
      const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, rr);
      g.addColorStop(0, isDark ? "rgba(255,255,255,0.035)" : "rgba(130,98,64,0.048)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }

    // 3. Subtle laid wire lines (characteristic of fine stationery)
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark ? "rgba(255,255,255,0.025)" : "rgba(110,82,52,0.042)";
    for (let y = 0; y < size; y += 11) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(size, y + 0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = isDark ? "rgba(255,255,255,0.03)" : "rgba(110,82,52,0.035)";
    for (let x = 32; x < size; x += 95) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, size);
      ctx.stroke();
    }

    // 4. Organic micro cotton fibers
    for (let i = 0; i < 210; i++) {
      const fx = Math.random() * size;
      const fy = Math.random() * size;
      const len = 5 + Math.random() * 14;
      const ang = Math.random() * Math.PI * 2;
      const cx = fx + Math.cos(ang + 0.5) * (len * 0.5);
      const cy = fy + Math.sin(ang + 0.5) * (len * 0.5);
      const ex = fx + Math.cos(ang) * len;
      const ey = fy + Math.sin(ang) * len;
      ctx.strokeStyle =
        Math.random() > 0.45
          ? isDark
            ? "rgba(235,228,255,0.085)"
            : "rgba(128,96,62,0.11)"
          : isDark
            ? "rgba(255,255,255,0.06)"
            : "rgba(255,252,244,0.38)";
      ctx.lineWidth = 0.6 + Math.random() * 0.55;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();
    }

    // 5. Natural tiny flecks
    for (let i = 0; i < 42; i++) {
      const bx = Math.random() * size;
      const by = Math.random() * size;
      ctx.fillStyle = isDark ? "rgba(230,224,255,0.09)" : "rgba(104,76,48,0.16)";
      ctx.beginPath();
      ctx.arc(bx, by, 0.5 + Math.random() * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    return `url("${c.toDataURL("image/png")}")`;
  }

  try {
    cachedPaperUrls = {
      light: buildTile(false),
      dark: buildTile(true)
    };
    document.documentElement.style.setProperty("--paper-grain-light", cachedPaperUrls.light);
    document.documentElement.style.setProperty("--paper-grain-dark", cachedPaperUrls.dark);
  } catch {
    cachedPaperUrls = { light: "none", dark: "none" };
  }
  return cachedPaperUrls;
}

/**
 * Floating canvas particle bursts (hearts, sparkles, confetti).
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

  const palettes = [
    "#E879F9",
    "#A855F7",
    "#67E8F9",
    "#F472B6",
    "#FDE68A",
    "#FFFFFF"
  ];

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
 * Front-facing 3D Envelope controller:
 * - Zero backside flip (clamped sway only)
 * - Zero swipe gestures (click-to-open only)
 * - Supports lockedOnly mode for home screen and onOpen synchronous hook for audio autoplay
 */
export function create3DEnvelope({
  stage,
  tiltWrap,
  body,
  sealBtn,
  letterEl,
  openFullBtn,
  lockedOnly = false,
  motion = true,
  onLockedTap,
  onOpen,
  onCompleteReveal
}) {
  let motionEnabled = Boolean(motion);
  let opened = false;
  let revealTimer = null;
  let rx = 0;
  let ry = 0;
  let targetRx = 0;
  let targetRy = 0;
  let rafId = null;

  function stepTilt() {
    if (!motionEnabled) {
      rafId = null;
      return;
    }
    rx += (targetRx - rx) * 0.1;
    ry += (targetRy - ry) * 0.1;
    tiltWrap.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    rafId = requestAnimationFrame(stepTilt);
  }

  function startTiltLoop() {
    if (motionEnabled && !rafId) rafId = requestAnimationFrame(stepTilt);
  }

  const onMove = (e) => {
    if (!motionEnabled) return;
    const rect = tiltWrap.getBoundingClientRect();
    const px = (e.clientX - (rect.left + rect.width / 2)) / Math.max(120, rect.width);
    const py = (e.clientY - (rect.top + rect.height / 2)) / Math.max(120, rect.height);
    targetRy = Math.max(-13, Math.min(13, px * 15));
    targetRx = Math.max(-10, Math.min(10, -py * 12));
  };

  const onOrient = (e) => {
    if (!motionEnabled || e.beta == null || e.gamma == null) return;
    targetRx = Math.max(-9, Math.min(9, -(e.beta - 42) * 0.22));
    targetRy = Math.max(-11, Math.min(11, e.gamma * 0.26));
  };

  const triggerOpen = (e) => {
    if (e) e.stopPropagation();
    if (lockedOnly) {
      onLockedTap?.();
      return;
    }
    if (opened) return;
    opened = true;
    // Call synchronously inside click handler so browser allows voice-note autoplay
    onOpen?.();
    stage.classList.add("is-open");
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => {
      if (openFullBtn) openFullBtn.classList.remove("hidden");
    }, 820);
  };

  const onBodyClick = (e) => {
    if (lockedOnly) {
      onLockedTap?.();
      return;
    }
    if (opened && letterEl && e.target.closest("#rev-env-letter")) {
      onCompleteReveal?.();
      return;
    }
    if (!opened) triggerOpen(e);
  };

  const onKey = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (lockedOnly) onLockedTap?.();
      else if (!opened) triggerOpen(e);
      else onCompleteReveal?.();
    }
  };

  const onOpenFull = (e) => {
    e.stopPropagation();
    onCompleteReveal?.();
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("deviceorientation", onOrient);
  body.addEventListener("click", onBodyClick);
  body.addEventListener("keydown", onKey);
  sealBtn?.addEventListener("click", triggerOpen);
  letterEl?.addEventListener("click", onOpenFull);
  openFullBtn?.addEventListener("click", onOpenFull);

  stage.classList.toggle("motion-off", !motionEnabled);
  startTiltLoop();

  return {
    reset() {
      opened = false;
      clearTimeout(revealTimer);
      stage.classList.remove("is-open");
      if (openFullBtn) openFullBtn.classList.add("hidden");
    },
    setMotion(enabled) {
      motionEnabled = Boolean(enabled);
      stage.classList.toggle("motion-off", !motionEnabled);
      if (!motionEnabled) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        targetRx = 0;
        targetRy = 0;
        rx = 0;
        ry = 0;
        tiltWrap.style.transform = "";
      } else {
        startTiltLoop();
      }
    },
    destroy() {
      clearTimeout(revealTimer);
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("deviceorientation", onOrient);
      body.removeEventListener("click", onBodyClick);
      body.removeEventListener("keydown", onKey);
      sealBtn?.removeEventListener("click", triggerOpen);
      letterEl?.removeEventListener("click", onOpenFull);
      openFullBtn?.removeEventListener("click", onOpenFull);
    }
  };
}

/**
 * Interactive gold scratch-off foil layer. Calls onComplete() past 42% cleared.
 */
export function initScratchCard(canvas, onComplete) {
  const ctx = canvas.getContext("2d");
  const w = (canvas.width = canvas.offsetWidth || 310);
  const h = (canvas.height = canvas.offsetHeight || 215);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#B88930");
  grad.addColorStop(0.5, "#F3DC89");
  grad.addColorStop(1, "#A67621");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(42, 33, 28, 0.78)";
  ctx.font = "600 17px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Scratch here to reveal", w / 2, h / 2 - 6);
  ctx.font = "400 13px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("Rub across the gold foil", w / 2, h / 2 + 18);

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
        onComplete();
      }, 460);
    }
  }

  canvas.onpointerdown = (e) => {
    scratching = true;
    canvas.setPointerCapture(e.pointerId);
    scratchAt(e.clientX, e.clientY);
  };
  canvas.onpointermove = (e) => {
    if (scratching) scratchAt(e.clientX, e.clientY);
  };
  canvas.onpointerup = () => (scratching = false);
  canvas.onpointercancel = () => (scratching = false);
}

/**
 * Interactive pointer & phone-tilt 3D parallax for the revealed paper card.
 */
export function attachCardParallax(el) {
  let active = true;

  function applyTilt(rx, ry) {
    if (!active) return;
    el.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  }

  const onMove = (e) => {
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    applyTilt(-py * 4.5, px * 4.5);
  };
  const onLeave = () => applyTilt(0, 0);

  const onOrient = (e) => {
    if (e.beta == null || e.gamma == null) return;
    const rx = Math.max(-5, Math.min(5, (e.beta - 42) * 0.12));
    const ry = Math.max(-5, Math.min(5, e.gamma * 0.14));
    applyTilt(-rx, ry);
  };

  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerleave", onLeave);
  window.addEventListener("deviceorientation", onOrient);

  return () => {
    active = false;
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
