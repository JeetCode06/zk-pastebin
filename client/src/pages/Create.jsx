import { useState } from "react";
import { encryptPaste, hasCrypto } from "../crypto.js";
import { LANGS } from "../languages.js";

const EXPIRIES = [[600, "10 minutes"], [3600, "1 hour"], [86400, "1 day"]];
const MAX_BYTES = 100_000;

export default function Create() {
  const [text, setText] = useState("");
  const [lang, setLang] = useState("plaintext");
  const [expiry, setExpiry] = useState(3600);
  const [burn, setBurn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  if (!hasCrypto()) return <p>This page needs HTTPS (or localhost) because it uses the Web Crypto API.</p>;

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setLink("");
    if (!text.trim()) return setError("Write something first.");
    if (new TextEncoder().encode(text).length > MAX_BYTES) return setError("Too large (max 100 KB).");

    setBusy(true);
    try {
      const { ciphertext, iv, key } = await encryptPaste({ text, lang });
      const res = await fetch("/api/pastes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ciphertext, iv, expiresInSeconds: expiry, burn }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Server error (${res.status})`);
      setLink(`${window.location.origin}/p/${data.id}#${key}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <form onSubmit={submit}>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste text or code…" rows={14} />
      <div className="row">
        <select value={lang} onChange={(e) => setLang(e.target.value)}>
          {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select value={expiry} onChange={(e) => setExpiry(Number(e.target.value))}>
          {EXPIRIES.map(([s, l]) => <option key={s} value={s}>{l}</option>)}
        </select>
        <label><input type="checkbox" checked={burn} onChange={(e) => setBurn(e.target.checked)} /> Burn after reading</label>
        <button disabled={busy}>{busy ? "Encrypting…" : "Create link"}</button>
      </div>
      {error && <p className="err">{error}</p>}
      {link && (
        <div className="link">
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
          <button type="button" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
        </div>
      )}
    </form>
  );
}