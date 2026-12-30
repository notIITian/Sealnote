/**
 * Gesture-driven interactive animations:
 * - Floating canvas particle bursts (hearts, sparkles, confetti, petals)
 * - 3D envelope drag-up / tap wax-seal opening
 * - Scratch-off gold foil canvas reveal
 * - Ribbon-pull slider reveal
 * - Touch / device-orientation tilt parallax
 * - Shake-to-celebrate listener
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
    "#8B2E2E",
    "#C89B3C",
    "#E3A587",
    "#F4D35E",
    "#FFF6EA",
    "#D96B6B"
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
 * Interactive pointer & phone-tilt 3D parallax for revealed card.
 */
export function attachCardParallax(el) {
  let active = true;

  function applyTilt(rx, ry) {
    if (!active) return;
    el.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  }

  const onMove = (e) => {
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    applyTilt(-py * 7, px * 7);
  };
  const onLeave = () => applyTilt(0, 0);

  const onOrient = (e) => {
    if (e.beta == null || e.gamma == null) return;
    const rx = Math.max(-7, Math.min(7, (e.beta - 40) * 0.16));
    const ry = Math.max(-7, Math.min(7, e.gamma * 0.18));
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
