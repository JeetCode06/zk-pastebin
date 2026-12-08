import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { decryptPaste, hasCrypto, KEY_RE } from "../crypto.js";
import { highlight } from "../languages.js";

const NOT_FOUND = "This paste does not exist, has expired, or was already read.";

export default function View() {
  const { id } = useParams();
  const key = globalThis.location.hash.slice(1);
  const [meta, setMeta] = useState(null);
  const [paste, setPaste] = useState(null);
  const [message, setMessage] = useState("");
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    fetch(`/api/pastes/${encodeURIComponent(id)}/meta`)
      .then(async (res) => {
        if (res.ok) setMeta(await res.json());
        else setMessage(res.status === 404 ? NOT_FOUND : `Could not load this paste (error ${res.status}).`);
      })
      .catch(() => setMessage("Could not reach the server."));
  }, [id]);

  async function openPaste() {
    setOpening(true);
    try {
      const res = await fetch(`/api/pastes/${encodeURIComponent(id)}/open`, { method: "POST" });
      if (res.status === 404) {
        setMessage(NOT_FOUND);
        return;
      }
      if (!res.ok) throw new Error(`server error ${res.status}`);
      setPaste(await decryptPaste(await res.json(), key));
    } catch (err) {
      const reason = err.name === "OperationError" ? "Wrong key, or the data was altered." : "Could not read this paste.";
      setMessage(meta.burn ? `${reason} It was a burn-after-reading paste, so it is now gone.` : reason);
    }
  }

  if (!hasCrypto()) return <p>This page needs HTTPS (or localhost) because it uses the Web Crypto API.</p>;
  if (message) return <p className="err">{message}</p>;
  if (paste) {
    const html = highlight(paste.text, paste.lang);
    return html
      ? <pre><code className="hljs" dangerouslySetInnerHTML={{ __html: html }} /></pre>
      : <pre>{paste.text}</pre>;
  }
  if (!meta) return <p>Loading…</p>;
  if (!KEY_RE.test(key)) {
    return <p className="err">This link is missing its decryption key, or it got cut off. Ask for the full link.</p>;
  }

  return (
    <div>
      {meta.burn && (
        <p className="warn">This paste self-destructs once revealed. Refreshing afterwards will not bring it back.</p>
      )}
      <button type="button" onClick={openPaste} disabled={opening}>
        {opening ? "Opening…" : "Reveal paste"}
      </button>
    </div>
  );
}
