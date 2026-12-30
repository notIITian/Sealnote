/**
 * Client-side privacy utilities using the native Web Crypto API:
 * - Cryptographically random 12-digit numeric code (XXXX-XXXX-XXXX)
 * - SHA-256 doc ID (hex) and owner revoke token hash (Base64 for Firestore rules)
 * - PBKDF2 + AES-GCM-256 encryption so raw Firestore docs hold ciphertext only
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

export function normalizeCode(input) {
  return String(input || "").replace(/\D/g, "").slice(0, 12);
}

export function formatCode(input) {
  const digits = normalizeCode(input);
  return digits.replace(/(\d{4})(?=\d)/g, "$1-");
}

export function generate12DigitCode() {
  // Rejection sampling avoids modulo bias across 12 digits
  const digits = [];
  const buf = new Uint8Array(1);
  while (digits.length < 12) {
    crypto.getRandomValues(buf);
    if (buf[0] < 250) digits.push(String(buf[0] % 10));
  }
  return digits.join("");
}

export function generateOwnerToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes); // 48 hex chars (192 bits entropy)
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function sha256Hex(str) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(str));
  return bytesToHex(new Uint8Array(digest));
}

export async function sha256Base64(str) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(str));
  return bytesToBase64(new Uint8Array(digest));
}

async function deriveAesKey(code, saltBytes) {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(`sealnote:v1:${code}`),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations: 100000,
      hash: "SHA-256"
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptPayload(payloadObj, rawCode) {
  const code = normalizeCode(rawCode);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(code, salt);

  const plaintext = enc.encode(JSON.stringify(payloadObj));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext)
  );

  return {
    ciphertext: bytesToBase64(encrypted),
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt)
  };
}

export async function decryptPayload(docData, rawCode) {
  const code = normalizeCode(rawCode);
  const salt = base64ToBytes(docData.salt);
  const iv = base64ToBytes(docData.iv);
  const ciphertext = base64ToBytes(docData.ciphertext);
  const key = await deriveAesKey(code, salt);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );
  return JSON.parse(dec.decode(decrypted));
}
