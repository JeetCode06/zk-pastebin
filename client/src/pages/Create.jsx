import { useState } from "react";
import { encryptPaste, hasCrypto } from "../crypto.js";
import { LANGS } from "../languages.js";

const EXPIRIES = [[600, "10 minutes"], [3600, "1 hour"], [86400, "1 day"]];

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

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLink("");
    setCopied(false);
    if (!text.trim()) {
      setError("Write something first.");
      return;
    }
    setBusy(true);
    try {
      const { ciphertext, iv, key } = await encryptPaste({ text, lang });
      const res = await fetch("/api/pastes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ciphertext, iv, burn, expiresInSeconds: expiry }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Server error (${res.status})`);
      setLink(`${globalThis.location.origin}/p/${data.id}#${key}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError("Couldn't copy. Select the link and copy it yourself.");
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <textarea
        aria-label="Paste content"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste text or code…"
        rows={14}
      />
      <div className="row">
        <label>
          Language{" "}
          <select value={lang} onChange={(e) => setLang(e.target.value)}>
            {LANGS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          Expires in{" "}
          <select value={expiry} onChange={(e) => setExpiry(Number(e.target.value))}>
            {EXPIRIES.map(([seconds, label]) => <option key={seconds} value={seconds}>{label}</option>)}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={burn} onChange={(e) => setBurn(e.target.checked)} /> Burn after reading
        </label>
        <button type="submit" disabled={busy}>{busy ? "Encrypting…" : "Create link"}</button>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      {link && (
        <div className="link">
          <input aria-label="Share link" readOnly value={link} onFocus={(e) => e.target.select()} />
          <button type="button" onClick={copyLink}>{copied ? "Copied" : "Copy"}</button>
        </div>
      )}
      {link && burn && <p className="warn">This link works once. Opening it, even by mistake, destroys the paste.</p>}
    </form>
  );
}
