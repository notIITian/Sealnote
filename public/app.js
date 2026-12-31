import { APP_CONFIG } from "./config.js";
import {
  generate12DigitCode,
  formatCode,
  normalizeCode
} from "./crypto.js";
import { uploadMediaFile, validateSafeMediaUrl } from "./cloudinary.js";
import {
  isLiveBackend,
  savePrivateCard,
  unlockPrivateCard,
  revokePrivateCard,
  submitAbuseReport
} from "./firebase-client.js";
import {
  createCosmosEngine,
  create3DEnvelope,
  createParticleSystem,
  initScratchCard,
  attachCardParallax,
  attachShakeBurst
} from "./effects.js";

const BG_PRESETS = {
  parchment: "linear-gradient(145deg,#FFF9F0,#F2E6D8)",
  rose: "linear-gradient(145deg,#FFF0F0,#F4D2D6)",
  sunset: "linear-gradient(145deg,#FBE3C8,#E8A89A)",
  sage: "linear-gradient(145deg,#EEF5EC,#C9DDC6)",
  night: "linear-gradient(145deg,#252035,#3F3147)"
};

const cosmos = createCosmosEngine(document.getElementById("cosmos-canvas"));
const fx = createParticleSystem(document.getElementById("fx-canvas"));
let homeEnv = null;

const state = {
  step: 1,
  code: generate12DigitCode(),
  font: "serif",
  bgType: "preset",
  bgValue: BG_PRESETS.parchment,
  bgFile: null,
  bgPreviewUrl: "",
  photos: [], // [{ file, previewUrl }]
  video: null, // { file, previewUrl }
  audio: null, // { file, previewUrl }
  recorder: null,
  recordChunks: [],
  activeCardCodeHash: "",
  manageTarget: null,
  cleanupFns: []
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2800);
}

function showView(name) {
  ["home", "create", "share", "unlock", "reveal", "manage"].forEach((v) => {
    $(`view-${v}`).classList.toggle("hidden", v !== name);
  });
  state.cleanupFns.forEach((fn) => fn());
  state.cleanupFns = [];
  if (name === "home" && homeEnv) homeEnv.resetInstant();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setCreateStep(step) {
  state.step = step;
  [1, 2, 3].forEach((n) => {
    $(`create-step-${n}`).classList.toggle("hidden", n !== step);
    document.querySelector(`[data-dot="${n}"]`).classList.toggle("active", n <= step);
  });
  $("wizard-step-label").textContent = `Step ${step}/3`;
  if (step === 3) renderLivePreview();
}

function getExpiryDateMs() {
  const preset = $("in-expiry-preset").value;
  const maxMs = Date.now() + APP_CONFIG.limits.maxExpiryDays * 86400000;
  if (preset !== "custom") {
    return Date.now() + Number(preset) * 86400000;
  }
  const val = $("in-expiry-date").value;
  if (!val) throw new Error("Choose an expiry date.");
  const chosen = new Date(`${val}T23:59:59`).getTime();
  if (isNaN(chosen) || chosen <= Date.now() + 60000) {
    throw new Error("Expiry date must be in the future.");
  }
  if (chosen > maxMs) {
    throw new Error(`Maximum expiry is ${APP_CONFIG.limits.maxExpiryDays} days.`);
  }
  return chosen;
}

/* ---------- Card DOM Renderer (textContent-only -> XSS-safe) ---------- */
function renderCardSurface(container, cardData, options = {}) {
  container.innerHTML = "";
  container.style.color = cardData.textColor || "#2A211C";

  if (cardData.bgType === "image" && cardData.bgImage) {
    const safeBg = validateSafeMediaUrl(cardData.bgImage);
    container.style.background = safeBg
      ? `linear-gradient(rgba(255,255,255,0.22), rgba(255,255,255,0.32)), url("${safeBg}") center/cover no-repeat`
      : BG_PRESETS.parchment;
  } else {
    container.style.background = cardData.bgValue || BG_PRESETS.parchment;
  }

  const fontCls =
    cardData.font === "hand"
      ? "font-hand"
      : cardData.font === "sans"
        ? "font-sans"
        : "font-serif";

  if (cardData.to) {
    const toEl = document.createElement("div");
    toEl.className = "card-to";
    toEl.textContent = `For ${cardData.to}`;
    container.appendChild(toEl);
  }

  const hEl = document.createElement("h2");
  hEl.className = `card-heading ${fontCls}`;
  hEl.textContent = cardData.heading || "Thinking of you";
  container.appendChild(hEl);

  const msgEl = document.createElement("p");
  msgEl.className = `card-body ${fontCls}`;
  msgEl.textContent = cardData.message || "Your message will appear here.";
  container.appendChild(msgEl);

  if (cardData.photos && cardData.photos.length) {
    const wrap = document.createElement("div");
    wrap.className = "card-photos";
    cardData.photos.forEach((p) => {
      const safe = validateSafeMediaUrl(typeof p === "string" ? p : p.url);
      if (!safe) return;
      const img = document.createElement("img");
      img.src = safe;
      img.alt = "Attached memory";
      img.loading = "lazy";
      wrap.appendChild(img);
    });
    container.appendChild(wrap);
  }

  if (cardData.video) {
    const safeV = validateSafeMediaUrl(typeof cardData.video === "string" ? cardData.video : cardData.video.url);
    if (safeV) {
      const vid = document.createElement("video");
      vid.className = "card-video";
      vid.src = safeV;
      vid.controls = true;
      vid.playsInline = true;
      vid.preload = "metadata";
      container.appendChild(vid);
    }
  }

  if (cardData.audio) {
    const safeA = validateSafeMediaUrl(typeof cardData.audio === "string" ? cardData.audio : cardData.audio.url);
    if (safeA) {
      const aWrap = document.createElement("div");
      aWrap.className = "audio-card";

      const row = document.createElement("div");
      row.className = "audio-card-row";
      const bars = document.createElement("div");
      bars.className = "wave-bars";
      for (let i = 0; i < 5; i++) bars.appendChild(document.createElement("span"));
      const lbl = document.createElement("strong");
      lbl.style.fontSize = "13px";
      lbl.style.color = "#2A211C";
      lbl.textContent = "Voice note / Audio";
      row.append(bars, lbl);

      // Reuse preloaded audio element during reveal so playback continues without restarting
      const audioEl = options.audioEl || document.createElement("audio");
      audioEl.controls = true;
      audioEl.preload = "auto";
      audioEl.playsInline = true;
      if (!audioEl.getAttribute("src")) audioEl.src = safeA;

      const syncBars = () => {
        bars.classList.toggle("playing", !audioEl.paused && !audioEl.ended);
      };
      syncBars();
      audioEl.addEventListener("play", () => {
        lbl.textContent = "Voice note / Audio";
        syncBars();
      });
      audioEl.addEventListener("pause", syncBars);
      audioEl.addEventListener("ended", syncBars);

      aWrap.append(row, audioEl);
      container.appendChild(aWrap);

      if (typeof options.onAudioReady === "function") {
        options.onAudioReady({ audioEl, labelEl: lbl });
      }
    }
  }

  if (cardData.from) {
    const fEl = document.createElement("div");
    fEl.className = "card-from";
    fEl.textContent = `— ${cardData.from}`;
    container.appendChild(fEl);
  }
}

function renderLivePreview() {
  renderCardSurface($("live-card-preview"), {
    to: $("in-to").value.trim(),
    heading: $("in-heading").value.trim() || "Happy Birthday!",
    message: $("in-message").value.trim() || "Write your message to preview it here.",
    from: $("in-from").value.trim(),
    font: state.font,
    textColor: $("in-text-color").value,
    bgType: state.bgType,
    bgValue: state.bgValue,
    bgImage: state.bgPreviewUrl,
    photos: state.photos.map((p) => p.previewUrl)
  });
}

/* ---------- Wrong-code client lockout ---------- */
const LOCK_KEY = "sealnote_lockout_v1";
function getLockState() {
  try {
    return JSON.parse(localStorage.getItem(LOCK_KEY) || '{"fails":0,"until":0}');
  } catch {
    return { fails: 0, until: 0 };
  }
}
function setLockState(s) {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify(s));
  } catch { /* ignore storage restrictions */ }
}

/* ---------- Init UI ---------- */
function init() {
  if (!isLiveBackend()) {
    $("demo-banner").classList.remove("hidden");
  }

  $("creator-code-display").textContent = formatCode(state.code);

  // Sync nebula mood pills & motion toggle
  const currentMood = cosmos.getMood();
  document.querySelectorAll(".mood-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.mood === currentMood);
    btn.addEventListener("click", () => {
      cosmos.setMood(btn.dataset.mood);
      document.querySelectorAll(".mood-btn").forEach((b) =>
        b.classList.toggle("is-active", b === btn)
      );
    });
  });

  const motionBtn = $("motion-toggle-btn");
  const syncMotionLabel = () => {
    const reduced = cosmos.getReducedMotion();
    if (motionBtn) {
      motionBtn.textContent = reduced ? "Motion: Reduced" : "Motion: On";
      motionBtn.setAttribute("aria-pressed", String(reduced));
    }
    if (homeEnv) homeEnv.syncMotion();
  };

  if (motionBtn) {
    motionBtn.addEventListener("click", () => {
      cosmos.setReducedMotion(!cosmos.getReducedMotion());
      syncMotionLabel();
      showToast(cosmos.getReducedMotion() ? "Motion reduced" : "Paper light motion enabled");
    });
  }

  // Locked front-facing 3D cosmic envelope on Home hero (cannot be unsealed without a valid code)
  homeEnv = create3DEnvelope({
    objectEl: $("home-env-obj"),
    zoneEl: $("home-env-zone"),
    sealEl: $("home-env-seal"),
    sheenEl: $("home-env-sheen"),
    spinBtn: $("home-env-spin-btn"),
    cosmos,
    locked: true,
    onLockedClick: () => {
      showView("unlock");
      showToast("Enter the 12-digit code to unseal a card.");
    }
  });
  syncMotionLabel();

  // Set default date bounds for custom expiry
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  const maxDay = new Date(Date.now() + APP_CONFIG.limits.maxExpiryDays * 86400000)
    .toISOString()
    .split("T")[0];
  $("in-expiry-date").min = tomorrow;
  $("in-expiry-date").max = maxDay;
  $("in-expiry-date").value = tomorrow;

  // Navigation (top-right Enter Code button removed)
  $("btn-home").addEventListener("click", () => {
    history.replaceState(null, "", window.location.pathname);
    showView("home");
  });
  $("btn-start-unlock").addEventListener("click", () => showView("unlock"));
  $("btn-start-create").addEventListener("click", () => {
    setCreateStep(1);
    showView("create");
  });
  $("btn-create-another").addEventListener("click", () => window.location.assign(window.location.pathname));
  $("btn-create-back").addEventListener("click", () => {
    if (state.step === 1) showView("home");
    else setCreateStep(state.step - 1);
  });

  // Font picker
  $("font-picker").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-font]");
    if (!btn) return;
    state.font = btn.dataset.font;
    document.querySelectorAll("#font-picker .chip").forEach((c) => c.classList.toggle("active", c === btn));
  });

  // Background presets
  $("bg-presets").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-bg]");
    if (!btn) return;
    const key = btn.dataset.bg;
    state.bgType = "preset";
    state.bgValue = BG_PRESETS[key];
    state.bgFile = null;
    state.bgPreviewUrl = "";
    $("btn-clear-bg-img").classList.add("hidden");
    $("in-text-color").value = key === "night" ? "#FFF7EE" : "#2A211C";
    document.querySelectorAll("#bg-presets .swatch").forEach((s) => s.classList.toggle("active", s === btn));
  });

  $("in-bg-color").addEventListener("input", (e) => {
    state.bgType = "solid";
    state.bgValue = e.target.value;
    state.bgFile = null;
    state.bgPreviewUrl = "";
    document.querySelectorAll("#bg-presets .swatch").forEach((s) => s.classList.remove("active"));
  });

  $("in-bg-file").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.bgType = "image";
    state.bgFile = file;
    state.bgPreviewUrl = URL.createObjectURL(file);
    $("btn-clear-bg-img").classList.remove("hidden");
    showToast("Background photo selected");
  });

  $("btn-clear-bg-img").addEventListener("click", () => {
    state.bgType = "preset";
    state.bgValue = BG_PRESETS.parchment;
    state.bgFile = null;
    state.bgPreviewUrl = "";
    $("in-bg-file").value = "";
    $("btn-clear-bg-img").classList.add("hidden");
  });

  // Media: Photos
  $("in-photos").addEventListener("change", (e) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      if (state.photos.length >= APP_CONFIG.limits.maxPhotos) {
        showToast(`Maximum ${APP_CONFIG.limits.maxPhotos} photos allowed.`);
        break;
      }
      state.photos.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    e.target.value = "";
    renderPhotoThumbs();
  });

  // Media: Video
  $("in-video").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > APP_CONFIG.limits.maxVideoMB * 1024 * 1024) {
      showToast(`Video exceeds ${APP_CONFIG.limits.maxVideoMB} MB limit.`);
      return;
    }
    state.video = { file, previewUrl: URL.createObjectURL(file) };
    renderVideoPreview();
  });

  // Media: Audio upload
  $("in-audio").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > APP_CONFIG.limits.maxAudioMB * 1024 * 1024) {
      showToast(`Audio exceeds ${APP_CONFIG.limits.maxAudioMB} MB limit.`);
      return;
    }
    state.audio = { file, previewUrl: URL.createObjectURL(file) };
    renderAudioPreview();
  });

  // Media: In-browser voice recording
  $("btn-record-audio").addEventListener("click", toggleVoiceRecording);

  // Step buttons
  $("btn-step1-next").addEventListener("click", () => {
    if (!$("in-heading").value.trim() || !$("in-message").value.trim()) {
      showToast("Please add both a heading and a message.");
      return;
    }
    setCreateStep(2);
  });
  $("btn-step2-next").addEventListener("click", () => setCreateStep(3));
  $("btn-regen-code").addEventListener("click", () => {
    state.code = generate12DigitCode();
    $("creator-code-display").textContent = formatCode(state.code);
  });
  $("in-expiry-preset").addEventListener("change", (e) => {
    $("custom-expiry-wrap").classList.toggle("hidden", e.target.value !== "custom");
  });

  // Seal & Publish Card
  $("btn-seal-send").addEventListener("click", handleSealCard);

  // Share actions
  $("btn-copy-code").addEventListener("click", () => copyText($("share-code").textContent, "Code copied!"));
  $("btn-copy-link").addEventListener("click", () => copyText($("share-url").value, "Private link copied!"));
  $("btn-copy-manage").addEventListener("click", () => copyText($("share-manage-url").value, "Secret delete link copied!"));

  // Unlock formatting & submit
  $("in-unlock-code").addEventListener("input", (e) => {
    e.target.value = formatCode(e.target.value);
  });
  $("btn-unlock-submit").addEventListener("click", () => handleUnlock($("in-unlock-code").value));

  // Reveal toolbar
  $("btn-burst-hearts").addEventListener("click", (e) => {
    const rect = e.target.getBoundingClientRect();
    fx.burst(rect.left + rect.width / 2, rect.top, 36, "mixed");
    cosmos.burst(rect.left + rect.width / 2, rect.top, 34);
  });

  // Report modal
  $("btn-report-card").addEventListener("click", () => $("report-modal").classList.remove("hidden"));
  $("btn-report-cancel").addEventListener("click", () => $("report-modal").classList.add("hidden"));
  $("btn-report-send").addEventListener("click", async () => {
    try {
      await submitAbuseReport({
        codeHash: state.activeCardCodeHash,
        reason: $("in-report-reason").value
      });
      $("report-modal").classList.add("hidden");
      showToast("Report submitted privately.");
    } catch {
      showToast("Could not send report right now.");
    }
  });

  // Sender revoke confirm
  $("btn-confirm-revoke").addEventListener("click", handleRevoke);

  // Register PWA service worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  // Handle direct link fragment (#open=123456789012 or #manage=CODE:TOKEN)
  routeFromHash();
  window.addEventListener("hashchange", routeFromHash);
}

function renderPhotoThumbs() {
  $("photo-count").textContent = `${state.photos.length} / ${APP_CONFIG.limits.maxPhotos}`;
  const grid = $("preview-photos");
  grid.innerHTML = "";
  state.photos.forEach((p, idx) => {
    const box = document.createElement("div");
    box.className = "thumb-item";
    const img = document.createElement("img");
    img.src = p.previewUrl;
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "thumb-remove";
    rm.textContent = "×";
    rm.onclick = () => {
      state.photos.splice(idx, 1);
      renderPhotoThumbs();
    };
    box.append(img, rm);
    grid.appendChild(box);
  });
}

function renderVideoPreview() {
  const wrap = $("preview-video");
  wrap.innerHTML = "";
  if (!state.video) return;
  const box = document.createElement("div");
  box.className = "media-preview-box";
  const vid = document.createElement("video");
  vid.src = state.video.previewUrl;
  vid.controls = true;
  vid.playsInline = true;
  const rm = document.createElement("button");
  rm.type = "button";
  rm.className = "btn-ghost-sm";
  rm.textContent = "Remove video";
  rm.onclick = () => { state.video = null; $("in-video").value = ""; renderVideoPreview(); };
  box.append(vid, rm);
  wrap.appendChild(box);
}

function renderAudioPreview() {
  const wrap = $("preview-audio");
  wrap.innerHTML = "";
  if (!state.audio) return;
  const box = document.createElement("div");
  box.className = "media-preview-box";
  const aud = document.createElement("audio");
  aud.src = state.audio.previewUrl;
  aud.controls = true;
  const rm = document.createElement("button");
  rm.type = "button";
  rm.className = "btn-ghost-sm";
  rm.textContent = "Remove audio";
  rm.onclick = () => { state.audio = null; $("in-audio").value = ""; renderAudioPreview(); };
  box.append(aud, rm);
  wrap.appendChild(box);
}

async function toggleVoiceRecording() {
  const btn = $("btn-record-audio");
  const status = $("record-status");

  if (state.recorder && state.recorder.state === "recording") {
    state.recorder.stop();
    btn.textContent = "🎙 Record voice";
    status.classList.add("hidden");
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    showToast("Voice recording is not supported on this browser.");
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.recordChunks = [];
    const rec = new MediaRecorder(stream);
    state.recorder = rec;
    rec.ondataavailable = (e) => { if (e.data.size > 0) state.recordChunks.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(state.recordChunks, { type: rec.mimeType || "audio/webm" });
      const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type });
      state.audio = { file, previewUrl: URL.createObjectURL(blob) };
      renderAudioPreview();
      showToast("Voice note attached!");
    };
    rec.start();
    btn.textContent = "⏹ Stop recording";
    status.textContent = "Recording... tap Stop when finished.";
    status.classList.remove("hidden");
  } catch {
    showToast("Microphone permission denied.");
  }
}

async function handleSealCard() {
  const btn = $("btn-seal-send");
  const pWrap = $("upload-progress-wrap");
  const pText = $("upload-status-text");
  const pBar = $("upload-progress-bar");

  let expiresAtMs;
  try {
    expiresAtMs = getExpiryDateMs();
  } catch (err) {
    showToast(err.message);
    return;
  }

  const maxViews = Math.max(1, Math.min(APP_CONFIG.limits.maxViewsAllowed, parseInt($("in-max-views").value, 10) || 1));

  btn.disabled = true;
  pWrap.classList.remove("hidden");
  pBar.style.width = "5%";

  try {
    const jobs = [];
    if (state.bgType === "image" && state.bgFile) jobs.push({ type: "bg", file: state.bgFile, kind: "image" });
    state.photos.forEach((p) => jobs.push({ type: "photo", file: p.file, kind: "image" }));
    if (state.video) jobs.push({ type: "video", file: state.video.file, kind: "video" });
    if (state.audio) jobs.push({ type: "audio", file: state.audio.file, kind: "audio" });

    let bgImage = "";
    const uploadedPhotos = [];
    let uploadedVideo = null;
    let uploadedAudio = null;

    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      pText.textContent = `Uploading ${job.kind} (${i + 1}/${jobs.length})...`;
      const result = await uploadMediaFile(job.file, job.kind, (pct) => {
        const overall = Math.round(((i + pct / 100) / jobs.length) * 85);
        pBar.style.width = `${overall}%`;
      });
      if (job.type === "bg") bgImage = result.url;
      else if (job.type === "photo") uploadedPhotos.push(result.url);
      else if (job.type === "video") uploadedVideo = result.url;
      else if (job.type === "audio") uploadedAudio = result.url;
    }

    pText.textContent = "Encrypting & sealing card...";
    pBar.style.width = "92%";

    const payload = {
      to: $("in-to").value.trim().slice(0, APP_CONFIG.limits.maxNameLen),
      heading: $("in-heading").value.trim().slice(0, APP_CONFIG.limits.maxHeadingLen),
      message: $("in-message").value.trim().slice(0, APP_CONFIG.limits.maxMessageLen),
      from: $("in-from").value.trim().slice(0, APP_CONFIG.limits.maxNameLen),
      font: state.font,
      textColor: $("in-text-color").value,
      reveal: $("in-reveal").value,
      bgType: state.bgType,
      bgValue: state.bgValue,
      bgImage,
      photos: uploadedPhotos,
      video: uploadedVideo,
      audio: uploadedAudio
    };

    const saved = await savePrivateCard({
      code: state.code,
      payload,
      maxViews,
      expiresAtMs
    });

    pBar.style.width = "100%";
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const openUrl = `${baseUrl}#open=${saved.code}`;
    const manageUrl = `${baseUrl}#manage=${saved.code}:${saved.ownerToken}`;

    $("share-code").textContent = formatCode(saved.code);
    $("share-url").value = openUrl;
    $("share-manage-url").value = manageUrl;

    const waText = encodeURIComponent(
      `I sent you a private SealNote card!\nOpen it here: ${openUrl}\n(Or enter code: ${formatCode(saved.code)})`
    );
    $("btn-whatsapp-share").href = `https://wa.me/?text=${waText}`;

    // Local client-side QR code inside a high-contrast white box
    const qrBox = $("qr-container");
    qrBox.innerHTML = "";
    if (window.qrcode) {
      const qr = window.qrcode(0, "M");
      qr.addData(openUrl);
      qr.make();
      const img = document.createElement("img");
      img.src = qr.createDataURL(6, 2);
      img.alt = "QR code to open private card";
      qrBox.appendChild(img);
    }

    showView("share");
    fx.burst(window.innerWidth / 2, window.innerHeight * 0.35, 36, "mixed");
    cosmos.burst(window.innerWidth / 2, window.innerHeight * 0.35, 42);
  } catch (err) {
    showToast(err.message || "Failed to seal card.");
  } finally {
    btn.disabled = false;
    pWrap.classList.add("hidden");
    pBar.style.width = "0%";
  }
}

async function handleUnlock(rawInput) {
  const errEl = $("unlock-error");
  errEl.classList.add("hidden");

  const lock = getLockState();
  if (Date.now() < lock.until) {
    const mins = Math.ceil((lock.until - Date.now()) / 60000);
    errEl.textContent = `Too many failed attempts. Please wait ${mins} min.`;
    errEl.classList.remove("hidden");
    return;
  }

  const code = normalizeCode(rawInput);
  if (code.length !== 12) {
    errEl.textContent = "Please enter all 12 digits.";
    errEl.classList.remove("hidden");
    return;
  }

  const btn = $("btn-unlock-submit");
  btn.disabled = true;
  btn.textContent = "Validating...";

  try {
    const res = await unlockPrivateCard(code);
    setLockState({ fails: 0, until: 0 });
    state.activeCardCodeHash = res.codeHash;
    startRevealStage(res);
  } catch (err) {
    const msgMap = {
      NOT_FOUND: "No card matches that 12-digit code.",
      REVOKED: "This card was revoked and deleted by the sender.",
      EXPIRED: "This card has passed its expiry date.",
      LIMIT_REACHED: "This card has reached its maximum number of opens.",
      UNAVAILABLE: "This card does not exist, has expired, was revoked, or reached its open limit.",
      DECRYPT_FAILED: "Could not decrypt this card."
    };
    if (err.message === "NOT_FOUND" || err.message === "UNAVAILABLE") {
      const nextFails = (lock.fails || 0) + 1;
      if (nextFails >= APP_CONFIG.limits.maxFailedAttempts) {
        setLockState({ fails: 0, until: Date.now() + APP_CONFIG.limits.lockoutMinutes * 60000 });
      } else {
        setLockState({ fails: nextFails, until: 0 });
      }
    }
    errEl.textContent = msgMap[err.message] || err.message || "Unable to open card.";
    errEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.textContent = "Open Card";
  }
}

function startRevealStage(res) {
  showView("reveal");
  $("reveal-stage").classList.remove("hidden");
  $("revealed-wrap").classList.add("hidden");
  ["envelope-widget", "scratch-widget", "ribbon-widget"].forEach((id) =>
    $(id).classList.add("hidden")
  );

  // Preload attached audio immediately so it starts cleanly with the reveal gesture
  const safeAudioUrl = res.payload.audio
    ? validateSafeMediaUrl(typeof res.payload.audio === "string" ? res.payload.audio : res.payload.audio.url)
    : "";
  const sharedAudio = safeAudioUrl ? document.createElement("audio") : null;
  if (sharedAudio) {
    sharedAudio.controls = true;
    sharedAudio.preload = "auto";
    sharedAudio.playsInline = true;
    sharedAudio.src = safeAudioUrl;
    sharedAudio.load();
  }

  let audioLabelEl = null;
  let detachAutoplayFallback = null;
  let playPending = false;

  const clearAutoplayFallback = () => {
    if (detachAutoplayFallback) {
      detachAutoplayFallback();
      detachAutoplayFallback = null;
    }
  };

  const tryAutoPlayAudio = () => {
    if (!sharedAudio || playPending || sharedAudio.ended || !sharedAudio.paused) return;

    let playPromise;
    try {
      playPromise = sharedAudio.play();
    } catch {
      playPromise = null;
    }

    if (playPromise && typeof playPromise.then === "function") {
      playPending = true;
      playPromise
        .then(() => {
          playPending = false;
          clearAutoplayFallback();
          if (audioLabelEl) audioLabelEl.textContent = "Voice note / Audio";
        })
        .catch(() => {
          playPending = false;
          // If the browser blocks autoplay (e.g., delayed scratch reveal on Safari), unlock on next tap
          if (audioLabelEl) audioLabelEl.textContent = "Voice note · Tap anywhere to play";
          if (detachAutoplayFallback) return;

          const revealView = $("view-reveal");
          const onFirstTap = (e) => {
            if (e.target && e.target.closest && e.target.closest("audio, video, #btn-home, #btn-report-card, #report-modal")) {
              return;
            }
            clearAutoplayFallback();
            sharedAudio.play().catch(() => {});
          };
          const onManualPlay = () => clearAutoplayFallback();

          if (revealView) revealView.addEventListener("pointerdown", onFirstTap, { passive: true });
          sharedAudio.addEventListener("play", onManualPlay, { once: true });
          detachAutoplayFallback = () => {
            if (revealView) revealView.removeEventListener("pointerdown", onFirstTap);
            sharedAudio.removeEventListener("play", onManualPlay);
          };
        });
    }
  };

  if (sharedAudio) {
    state.cleanupFns.push(() => {
      clearAutoplayFallback();
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    });
  }

  let revEnv = null;

  const completeReveal = () => {
    if (revEnv) {
      revEnv.destroy();
      revEnv = null;
    }
    $("reveal-stage").classList.add("hidden");
    $("revealed-wrap").classList.remove("hidden");

    const finalCard = $("final-card");
    renderCardSurface(finalCard, res.payload, {
      audioEl: sharedAudio,
      onAudioReady: ({ labelEl }) => {
        audioLabelEl = labelEl;
      }
    });

    // Start audio right on card reveal (or continue seamlessly if started on wax seal tap)
    tryAutoPlayAudio();

    $("meta-views").textContent = `${res.viewsLeft} open${res.viewsLeft === 1 ? "" : "s"} left`;
    const hoursLeft = Math.max(0, Math.round((res.expiresAtMs - Date.now()) / 3600000));
    $("meta-expiry").textContent =
      hoursLeft >= 48 ? `Expires in ${Math.round(hoursLeft / 24)}d` : `Expires in ${hoursLeft}h`;

    fx.burst(window.innerWidth / 2, window.innerHeight * 0.35, 48, "mixed");
    cosmos.burst(window.innerWidth / 2, window.innerHeight * 0.35, 52);

    const onCardTap = (e) => {
      if (e.target.closest("audio, video, button")) return;
      fx.burst(e.clientX, e.clientY, 18, "sparkles");
    };
    finalCard.addEventListener("click", onCardTap);

    const offParallax = attachCardParallax(finalCard);
    const offShake = attachShakeBurst(() => {
      fx.burst(window.innerWidth / 2, window.innerHeight * 0.3, 30, "hearts");
      cosmos.burst(window.innerWidth / 2, window.innerHeight * 0.3, 28);
    });
    state.cleanupFns.push(
      () => finalCard.removeEventListener("click", onCardTap),
      offParallax,
      offShake
    );
  };

  const style = res.payload.reveal || "envelope";
  if (style === "scratch") {
    $("scratch-widget").classList.remove("hidden");
    initScratchCard($("scratch-canvas"), completeReveal);
  } else if (style === "ribbon") {
    $("ribbon-widget").classList.remove("hidden");
    const slider = $("in-ribbon-slider");
    slider.value = "0";
    slider.oninput = () => {
      if (Number(slider.value) >= 92) {
        slider.oninput = null;
        completeReveal();
      }
    };
  } else {
    // Post-unlock front-facing 3D cosmic envelope: click/tap wax seal -> card slides out in front -> Open Full Card
    $("envelope-widget").classList.remove("hidden");
    $("rev-env-eyebrow").textContent = res.payload.to ? `For ${res.payload.to}` : "Encrypted · For You";
    $("rev-env-title").textContent = res.payload.heading || "Your Private Card";
    $("rev-env-sub").textContent = "Tap below to reveal your full message & media.";

    revEnv = create3DEnvelope({
      objectEl: $("rev-env-obj"),
      zoneEl: $("rev-env-zone"),
      sealEl: $("rev-env-seal"),
      innerCardEl: $("rev-env-card"),
      ctaEl: $("rev-env-cta"),
      sheenEl: $("rev-env-sheen"),
      unsealBtn: $("rev-env-unseal-btn"),
      readBtn: $("rev-env-read-btn"),
      spinBtn: $("rev-env-spin-btn"),
      cosmos,
      onOpen: tryAutoPlayAudio,
      onCtaClick: completeReveal,
      initialAutoSpin: true
    });
    revEnv.resetInstant();

    state.cleanupFns.push(() => {
      if (revEnv) {
        revEnv.destroy();
        revEnv = null;
      }
    });
  }
}

async function handleRevoke() {
  if (!state.manageTarget) return;
  const btn = $("btn-confirm-revoke");
  const status = $("manage-status");
  btn.disabled = true;
  try {
    await revokePrivateCard(state.manageTarget.code, state.manageTarget.token);
    status.textContent = "Card revoked and encrypted content erased permanently.";
    status.classList.remove("hidden");
    showToast("Card revoked!");
  } catch (err) {
    status.textContent = err.message || "Could not revoke card.";
    status.classList.remove("hidden");
    btn.disabled = false;
  }
}

function routeFromHash() {
  const hash = window.location.hash || "";
  if (hash.startsWith("#open=")) {
    const code = normalizeCode(hash.slice(6));
    if (code.length === 12) {
      $("in-unlock-code").value = formatCode(code);
      showView("unlock");
      return;
    }
  }
  if (hash.startsWith("#manage=")) {
    const [code, token] = hash.slice(8).split(":");
    if (normalizeCode(code).length === 12 && token) {
      state.manageTarget = { code: normalizeCode(code), token };
      $("manage-code-display").textContent = formatCode(code);
      $("manage-status").classList.add("hidden");
      $("btn-confirm-revoke").disabled = false;
      showView("manage");
      return;
    }
  }
  showView("home");
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    showToast("Copy failed — select and copy manually.");
  }
}

init();
