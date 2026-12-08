const enc = new TextEncoder();
const dec = new TextDecoder();

export const MAX_PAYLOAD_BYTES = 100_000;
export const KEY_RE = /^[A-Za-z0-9_-]{43}$/; // 32-byte key in base64url

export const hasCrypto = () => Boolean(globalThis.crypto?.subtle);

export function toB64(bytes) {
  let s = "";
  // Chunked: spreading a huge array into one call exceeds the argument limit.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCodePoint(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function fromB64(str) {
  const b = str.replaceAll("-", "+").replaceAll("_", "/");
  const bin = atob(b + "=".repeat((4 - (b.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.codePointAt(0));
}

export async function encryptPaste(payload) {
  const data = enc.encode(JSON.stringify(payload));
  if (data.length > MAX_PAYLOAD_BYTES) throw new Error("Too large (max 100 KB).");

  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const buf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
  const raw = await crypto.subtle.exportKey("raw", key);
  return { ciphertext: toB64(new Uint8Array(buf)), iv: toB64(iv), key: toB64(new Uint8Array(raw)) };
}

export async function decryptPaste({ ciphertext, iv }, keyB64) {
  const key = await crypto.subtle.importKey("raw", fromB64(keyB64), { name: "AES-GCM" }, false, ["decrypt"]);
  const buf = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
  return JSON.parse(dec.decode(buf));
}
