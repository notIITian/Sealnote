/**
 * Firebase Spark (Firestore) adapter using official Firebase JS SDK 13.5.1 ESM CDN.
 * Automatically switches to IndexedDB/localStorage demo store if config.js is still placeholder.
 */
import { APP_CONFIG, isFirebaseConfigured } from "./config.js";
import {
  normalizeCode,
  sha256Hex,
  sha256Base64,
  encryptPayload,
  decryptPayload,
  generateOwnerToken
} from "./crypto.js";

let sdkPromise = null;

async function getFirestoreSdk() {
  if (!sdkPromise) {
    sdkPromise = (async () => {
      const [{ initializeApp }, fs] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js")
      ]);
      const app = initializeApp(APP_CONFIG.firebase);
      const db = fs.getFirestore(app);
      return { db, ...fs };
    })();
  }
  return sdkPromise;
}

/* ---------- Local Demo Fallback (for testing before Firebase setup) ---------- */
const LOCAL_DB_NAME = "sealnote_local_v1";
function openLocalDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(LOCAL_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("cards")) {
        req.result.createObjectStore("cards", { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function localPut(record) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("cards", "readwrite");
    tx.objectStore("cards").put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function localGet(id) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("cards", "readonly");
    const req = tx.objectStore("cards").get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

/* ---------- Public API ---------- */

export function isLiveBackend() {
  return isFirebaseConfigured();
}

export async function savePrivateCard({ code, payload, maxViews, expiresAtMs }) {
  const cleanCode = normalizeCode(code);
  if (cleanCode.length !== 12) throw new Error("Code must be exactly 12 digits.");

  const codeHash = await sha256Hex(cleanCode);
  const ownerToken = generateOwnerToken();
  const ownerTokenHash = await sha256Base64(ownerToken);
  const encrypted = await encryptPayload(payload, cleanCode);

  const hasMedia = Boolean(
    (payload.photos && payload.photos.length) ||
      payload.video ||
      payload.audio ||
      (payload.bgType === "image" && payload.bgImage)
  );

  if (!isLiveBackend()) {
    await localPut({
      id: codeHash,
      schemaVersion: 1,
      ...encrypted,
      ownerTokenHash,
      maxViews: Number(maxViews),
      viewsUsed: 0,
      revoked: false,
      hasMedia,
      createdAtMs: Date.now(),
      expiresAtMs
    });
    return { code: cleanCode, ownerToken, mode: "local" };
  }

  const { db, doc, setDoc, serverTimestamp, Timestamp } = await getFirestoreSdk();
  const ref = doc(db, "cards", codeHash);

  await setDoc(ref, {
    schemaVersion: 1,
    ciphertext: encrypted.ciphertext,
    iv: encrypted.iv,
    salt: encrypted.salt,
    ownerTokenHash,
    maxViews: Math.max(1, Math.min(APP_CONFIG.limits.maxViewsAllowed, Number(maxViews))),
    viewsUsed: 0,
    revoked: false,
    hasMedia,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(expiresAtMs)
  });

  return { code: cleanCode, ownerToken, mode: "firebase" };
}

/**
 * Validates card existence, expiry, revocation, and open count atomically.
 * Increments viewsUsed by +1 BEFORE decrypting so 1-time cards stay strict.
 */
export async function unlockPrivateCard(rawCode) {
  const cleanCode = normalizeCode(rawCode);
  if (cleanCode.length !== 12) {
    throw new Error("Please enter a valid 12-digit code.");
  }

  const codeHash = await sha256Hex(cleanCode);

  if (!isLiveBackend()) {
    const record = await localGet(codeHash);
    if (!record) throw new Error("NOT_FOUND");
    if (record.revoked) throw new Error("REVOKED");
    if (Date.now() >= record.expiresAtMs) throw new Error("EXPIRED");
    if (record.viewsUsed >= record.maxViews) throw new Error("LIMIT_REACHED");

    const updated = { ...record, viewsUsed: record.viewsUsed + 1 };
    await localPut(updated);

    const payload = await decryptPayload(record, cleanCode);
    return {
      payload,
      viewsUsed: updated.viewsUsed,
      maxViews: updated.maxViews,
      viewsLeft: Math.max(0, updated.maxViews - updated.viewsUsed),
      expiresAtMs: updated.expiresAtMs,
      codeHash,
      mode: "local"
    };
  }

  const { db, doc, runTransaction } = await getFirestoreSdk();
  const ref = doc(db, "cards", codeHash);

  let cardDocData;
  try {
    cardDocData = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error("NOT_FOUND");
      }
      const data = snap.data();
      if (data.revoked) throw new Error("REVOKED");
      const expMs = data.expiresAt?.toMillis?.() ?? 0;
      if (Date.now() >= expMs) throw new Error("EXPIRED");
      if (data.viewsUsed >= data.maxViews) throw new Error("LIMIT_REACHED");

      const nextViews = data.viewsUsed + 1;
      tx.update(ref, { viewsUsed: nextViews });
      return { ...data, viewsUsed: nextViews, expiresAtMs: expMs };
    });
  } catch (err) {
    // Firestore Security Rules return permission-denied when expired, revoked, or exhausted
    if (err?.code === "permission-denied") {
      throw new Error("UNAVAILABLE");
    }
    throw err;
  }

  let payload;
  try {
    payload = await decryptPayload(cardDocData, cleanCode);
  } catch {
    throw new Error("DECRYPT_FAILED");
  }

  return {
    payload,
    viewsUsed: cardDocData.viewsUsed,
    maxViews: cardDocData.maxViews,
    viewsLeft: Math.max(0, cardDocData.maxViews - cardDocData.viewsUsed),
    expiresAtMs: cardDocData.expiresAtMs,
    codeHash,
    mode: "firebase"
  };
}

/**
 * Permanently revokes a card AND wipes its encrypted payload using the sender's secret token.
 */
export async function revokePrivateCard(rawCode, ownerToken) {
  const cleanCode = normalizeCode(rawCode);
  if (cleanCode.length !== 12 || !ownerToken || ownerToken.length < 32) {
    throw new Error("Invalid manage link or token.");
  }
  const codeHash = await sha256Hex(cleanCode);

  if (!isLiveBackend()) {
    const record = await localGet(codeHash);
    if (!record) throw new Error("Card not found.");
    const tokenHash = await sha256Base64(ownerToken);
    if (tokenHash !== record.ownerTokenHash) throw new Error("Unauthorized revoke token.");
    await localPut({
      ...record,
      revoked: true,
      ciphertext: "",
      iv: "",
      salt: ""
    });
    return true;
  }

  const { db, doc, updateDoc } = await getFirestoreSdk();
  const ref = doc(db, "cards", codeHash);
  await updateDoc(ref, {
    revoked: true,
    revokeProof: ownerToken,
    ciphertext: "",
    iv: "",
    salt: ""
  });
  return true;
}

/**
 * Sends a write-only abuse report to /reports so the site owner can review safely.
 */
export async function submitAbuseReport({ codeHash, reason }) {
  if (!isLiveBackend()) return true;
  const { db, collection, addDoc, serverTimestamp } = await getFirestoreSdk();
  await addDoc(collection(db, "reports"), {
    codeHash: String(codeHash || "").slice(0, 64),
    reason: String(reason || "Other").slice(0, 300),
    createdAt: serverTimestamp()
  });
  return true;
}
