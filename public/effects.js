/**
 * Interactive cosmic nebula background, front-facing 3D envelope controller,
 * particle bursts, scratch-off foil, spring-lerped card parallax & shake detector.
 */

const MOODS = {
  rose: {
    bgTop: "#190935",
    bgMid: "#0d061f",
    bgVoid: "#05020b",
    accent: "#e04098",
    accentSecondary: "#8b3dff",
    accentTertiary: "#38bdf8",
    accentDark: "#c0267d",
    shadowGlow: "0 0 42px rgba(224, 64, 152, 0.34), 0 0 90px rgba(139, 61, 255, 0.2)",
    clouds: [
      [224, 64, 152],
      [139, 61, 255],
      [56, 189, 248],
      [190, 48, 128]
    ]
  },
  violet: {
    bgTop: "#16083b",
    bgMid: "#0a0422",
    bgVoid: "#04010d",
    accent: "#a855f7",
    accentSecondary: "#6366f1",
    accentTertiary: "#22d3ee",
    accentDark: "#9333ea",
    shadowGlow: "0 0 42px rgba(168, 85, 247, 0.36), 0 0 90px rgba(99, 102, 241, 0.24)",
    clouds: [
      [168, 85, 247],
      [99, 102, 241],
      [34, 211, 238],
      [126, 34, 206]
    ]
  },
  cyan: {
    bgTop: "#062338",
    bgMid: "#041424",
    bgVoid: "#020812",
    accent: "#22d3ee",
    accentSecondary: "#3b82f6",
    accentTertiary: "#34d399",
    accentDark: "#06b6d4",
    shadowGlow: "0 0 42px rgba(34, 211, 238, 0.32), 0 0 90px rgba(59, 130, 246, 0.2)",
    clouds: [
      [34, 211, 238],
      [59, 130, 246],
      [52, 211, 153],
      [14, 165, 233]
    ]
  }
};

/**
 * GPU-friendly 60fps cosmic galaxy nebula starfield canvas engine.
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

  const currentCloudColors = MOODS[activeMoodKey].clouds.map((rgb) => rgb.slice());
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false };
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let warpBoost = 0;

  const STAR_COUNT = 210;
  const stars = [];
  const shootingStars = [];
  const burstParticles = [];
  const nebulaBlobs = [
    { bx: 0.22, by: 0.28, radiusFactor: 0.42, colorIdx: 0, speed: 0.00018, drift: 0.06, phase: 0.2, alpha: 0.24 },
    { bx: 0.78, by: 0.34, radiusFactor: 0.46, colorIdx: 1, speed: 0.00014, drift: 0.07, phase: 1.7, alpha: 0.22 },
    { bx: 0.52, by: 0.72, radiusFactor: 0.48, colorIdx: 2, speed: 0.00016, drift: 0.05, phase: 3.1, alpha: 0.16 },
    { bx: 0.36, by: 0.56, radiusFactor: 0.34, colorIdx: 3, speed: 0.00022, drift: 0.08, phase: 4.5, alpha: 0.2 },
    { bx: 0.68, by: 0.74, radiusFactor: 0.36, colorIdx: 0, speed: 0.00019, drift: 0.06, phase: 5.2, alpha: 0.15 },
    { bx: 0.48, by: 0.22, radiusFactor: 0.32, colorIdx: 1, speed: 0.0002, drift: 0.04, phase: 2.4, alpha: 0.16 }
  ];

  function createStar(randomZ) {
    const tints = ["#ffffff", "#fce7f3", "#dbeafe", "#ede9fe", "#cffafe"];
    return {
      x: (Math.random() - 0.5) * 1800,
      y: (Math.random() - 0.5) * 1200,
      z: randomZ ? Math.random() * 1100 + 80 : 1180,
      prevZ: 1180,
      size: Math.random() * 1.65 + 0.55,
      twinkleOffset: Math.random() * Math.PI * 2,
      twinkleSpeed: Math.random() * 0.003 + 0.0012,
      color: tints[Math.floor(Math.random() * tints.length)]
    };
  }

  for (let i = 0; i < STAR_COUNT; i++) {
    const s = createStar(true);
    s.prevZ = s.z;
    stars.push(s);
  }

  function resize() {
    if (!canvas || !ctx) return;
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(viewW * dpr));
    canvas.height = Math.max(1, Math.floor(viewH * dpr));
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function applyMoodCSS(key) {
    const m = MOODS[key] || MOODS.rose;
    const root = document.documentElement;
    root.style.setProperty("--bg-top", m.bgTop);
    root.style.setProperty("--bg-mid", m.bgMid);
    root.style.setProperty("--bg-void", m.bgVoid);
    root.style.setProperty("--accent", m.accent);
    root.style.setProperty("--accent-secondary", m.accentSecondary);
    root.style.setProperty("--accent-tertiary", m.accentTertiary);
    root.style.setProperty("--accent-dark", m.accentDark);
    root.style.setProperty("--shadow-glow", m.shadowGlow);
  }

  function setMood(key) {
    if (!MOODS[key]) return;
    activeMoodKey = key;
    applyMoodCSS(key);
    try {
      localStorage.setItem("sealnote_mood_v1", key);
    } catch { /* ignore storage restrictions */ }
  }

  function setReducedMotion(flag) {
    reducedMotion = Boolean(flag);
    document.body.classList.toggle("reduced-motion", reducedMotion);
  }

  function burst(originX, originY, count = 42) {
    if (reducedMotion) return;
    const palette = currentCloudColors.map(
      (c) => `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`
    );
    palette.push("#ffffff");
    warpBoost = Math.min(warpBoost + 0.85, 1.75);

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 80 + Math.random() * 280;
      burstParticles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.5 + Math.random() * 2.7,
        alpha: 1,
        decay: 0.65 + Math.random() * 0.55,
        color: palette[Math.floor(Math.random() * palette.length)]
      });
    }
  }

  function spawnShootingStar() {
    const startX = Math.random() * viewW * 0.85;
    const startY = Math.random() * viewH * 0.42;
    const angle = Math.PI * (0.16 + Math.random() * 0.14);
    const speed = 560 + Math.random() * 320;
    shootingStars.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      len: 100 + Math.random() * 90,
      life: 0,
      maxLife: 0.75 + Math.random() * 0.45
    });
  }

  let nextMeteorTime = performance.now() + 2800;
  let lastFrameTime = performance.now();
  let rafId = null;

  function draw(timestamp) {
    if (!ctx) return;
    const now = typeof timestamp === "number" ? timestamp : performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    pointer.x += (pointer.targetX - pointer.x) * 0.06;
    pointer.y += (pointer.targetY - pointer.y) * 0.06;

    const targetMood = MOODS[activeMoodKey] || MOODS.rose;
    for (let i = 0; i < currentCloudColors.length; i++) {
      for (let ch = 0; ch < 3; ch++) {
        currentCloudColors[i][ch] += (targetMood.clouds[i][ch] - currentCloudColors[i][ch]) * 0.04;
      }
    }

    warpBoost *= Math.pow(0.22, dt);
    if (warpBoost < 0.005) warpBoost = 0;

    ctx.globalCompositeOperation = "source-over";
    const baseGrad = ctx.createRadialGradient(
      viewW * 0.5 + pointer.x * -18,
      viewH * 0.38 + pointer.y * -14,
      0,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.85
    );
    baseGrad.addColorStop(0, targetMood.bgTop);
    baseGrad.addColorStop(0.5, targetMood.bgMid);
    baseGrad.addColorStop(1, targetMood.bgVoid);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Faint Milky Way dust ribbon
    ctx.save();
    ctx.translate(viewW * 0.5, viewH * 0.5);
    ctx.rotate(-0.42);
    const bandColor = currentCloudColors[1];
    const bandGrad = ctx.createLinearGradient(0, -viewH * 0.24, 0, viewH * 0.24);
    bandGrad.addColorStop(0, "rgba(0,0,0,0)");
    bandGrad.addColorStop(0.5, `rgba(${Math.round(bandColor[0])}, ${Math.round(bandColor[1])}, ${Math.round(bandColor[2])}, 0.085)`);
    bandGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bandGrad;
    ctx.fillRect(-viewW, -viewH * 0.26, viewW * 2, viewH * 0.52);
    ctx.restore();

    // Breathing layered nebula gas clouds
    ctx.globalCompositeOperation = "screen";
    const minSide = Math.min(viewW, viewH);
    const maxSide = Math.max(viewW, viewH);
    for (let i = 0; i < nebulaBlobs.length; i++) {
      const b = nebulaBlobs[i];
      const t = reducedMotion ? 0 : now * b.speed;
      const cx = (b.bx + Math.sin(t + b.phase) * b.drift) * viewW + pointer.x * (-20 - i * 4);
      const cy = (b.by + Math.cos(t * 0.85 + b.phase) * b.drift) * viewH + pointer.y * (-16 - i * 3);
      const radius = (minSide * 0.45 + maxSide * 0.55) * b.radiusFactor * (1 + Math.sin(t * 1.4 + b.phase) * 0.08);
      const rgb = currentCloudColors[b.colorIdx];
      const r = Math.round(rgb[0]);
      const g = Math.round(rgb[1]);
      const bl = Math.round(rgb[2]);

      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${bl}, ${b.alpha})`);
      grad.addColorStop(0.42, `rgba(${r}, ${g}, ${bl}, ${(b.alpha * 0.42).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${bl}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3D perspective starfield
    const halfW = viewW * 0.5;
    const halfH = viewH * 0.5;
    const fov = Math.min(viewW, viewH) * 0.78 + 260;
    const speedZ = reducedMotion ? 0 : (36 + warpBoost * 520) * dt;

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.prevZ = s.z;
      s.z -= speedZ;
      if (s.z <= 12) {
        const recycled = createStar(false);
        s.x = recycled.x;
        s.y = recycled.y;
        s.z = recycled.z;
        s.prevZ = recycled.z;
        s.color = recycled.color;
        continue;
      }

      const depthFactor = 1 - s.z / 1200;
      const pxOff = pointer.x * -44 * depthFactor;
      const pyOff = pointer.y * -34 * depthFactor;
      const sx = (s.x / s.z) * fov + halfW + pxOff;
      const sy = (s.y / s.z) * fov + halfH + pyOff;
      if (sx < -40 || sx > viewW + 40 || sy < -40 || sy > viewH + 40) continue;

      const twinkle = reducedMotion ? 0.85 : 0.62 + 0.38 * Math.sin(now * s.twinkleSpeed + s.twinkleOffset);
      const alpha = Math.min(1, Math.max(0.08, depthFactor * 1.15 * twinkle));
      const rad = Math.max(0.45, s.size * (0.35 + depthFactor * 1.15));

      if (warpBoost > 0.08 && !reducedMotion) {
        const px = (s.x / s.prevZ) * fov + halfW + pxOff;
        const py = (s.y / s.prevZ) * fov + halfH + pyOff;
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = alpha * 0.7;
        ctx.lineWidth = rad;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }

      ctx.fillStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Occasional shooting stars
    if (!reducedMotion && now >= nextMeteorTime) {
      spawnShootingStar();
      nextMeteorTime = now + 3400 + Math.random() * 3800;
    }

    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const m = shootingStars[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        shootingStars.splice(i, 1);
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const fade = Math.sin((m.life / m.maxLife) * Math.PI);
      const norm = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / norm) * m.len;
      const ty = m.y - (m.vy / norm) * m.len;
      const mGrad = ctx.createLinearGradient(tx, ty, m.x, m.y);
      mGrad.addColorStop(0, "rgba(255,255,255,0)");
      mGrad.addColorStop(1, `rgba(255,240,250,${(fade * 0.92).toFixed(3)})`);
      ctx.strokeStyle = mGrad;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
    }

    // Interactive stardust burst particles
    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const p = burstParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.18, dt);
      p.vy *= Math.pow(0.18, dt);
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
    ctx.globalCompositeOperation = "source-over";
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
  const onSkyClick = (e) => {
    const t = e.target;
    if (
      t && t.closest &&
      t.closest("button, a, input, textarea, select, label, video, audio, .card-panel, .modal-card, .env-3d-object, .greeting-surface, .controls-dock")
    ) {
      return;
    }
    burst(e.clientX, e.clientY, 18);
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
  document.addEventListener("click", onSkyClick);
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
      document.removeEventListener("click", onSkyClick);
    }
  };
}

/**
 * Reusable front-facing 3D cosmic envelope (bounded sway, zero backside flip, click/tap only).
 */
export function create3DEnvelope({
  objectEl,
  zoneEl,
  sealEl,
  innerCardEl,
  ctaEl,
  sheenEl,
  unsealBtn,
  readBtn,
  spinBtn,
  cosmos,
  onCtaClick,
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

    const target = sealEl || objectEl;
    const rect = target.getBoundingClientRect();
    if (cosmos) cosmos.burst(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 48);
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
        const restBob = isOpen ? 46 : 0;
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
          targetBob = Math.sin(swayPhase * 1.35) * 7;
        } else if (isOpen) {
          targetRy = pointer.active ? pointer.x * 10 : Math.sin(now * 0.00085) * 3.5;
          targetRx = 6 + (pointer.active ? -pointer.y * 6 : Math.cos(now * 0.0007) * 2);
          targetBob = 54 + Math.sin(now * 0.0012) * 3;
        } else if (isClosing) {
          targetRy = 0;
          targetRx = 8;
          targetBob = 14;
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
  const onCardKey = (e) => {
    if (!isOpen) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      if (typeof onCtaClick === "function") onCtaClick();
    }
  };
  const onCta = (e) => {
    e.stopPropagation();
    if (typeof onCtaClick === "function") onCtaClick();
  };
  const onRead = () => { if (typeof onCtaClick === "function") onCtaClick(); };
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

  const palettes = ["#e04098", "#8b3dff", "#38bdf8", "#f4d35e", "#ff85c8", "#ffffff"];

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
