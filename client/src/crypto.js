const enc = new TextEncoder();
const dec = new TextDecoder();

export const hasCrypto = () => typeof crypto !== "undefined" && !!crypto.subtle;

export function toB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function fromB64(str) {
  const b = str.replaceAll("-", "+").replaceAll("_", "/");
  const bin = atob(b + "=".repeat((4 - (b.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function encryptPaste(payload) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = enc.encode(JSON.stringify(payload));
  const buf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
  const raw = await crypto.subtle.exportKey("raw", key);
  return { ciphertext: toB64(new Uint8Array(buf)), iv: toB64(iv), key: toB64(new Uint8Array(raw)) };
}

export async function decryptPaste({ ciphertext, iv }, keyB64) {
  const key = await crypto.subtle.importKey("raw", fromB64(keyB64), { name: "AES-GCM" }, false, ["decrypt"]);
  const buf = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
  return JSON.parse(dec.decode(buf));
}