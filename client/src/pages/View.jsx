import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { decryptPaste, hasCrypto } from "../crypto.js";
import { highlight } from "../languages.js";

const KEY_RE = /^[A-Za-z0-9_-]{43}$/;

export default function View() {
  const { id } = useParams();
  const key = window.location.hash.slice(1);
  const [status, setStatus] = useState("loading");
  const [meta, setMeta] = useState(null);
  const [paste, setPaste] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/api/pastes/${id}/meta`);
        if (cancelled) return;
        if (r.status === 404) return setStatus("notfound");
        if (!r.ok) return setStatus("error");
        setMeta(await r.json());
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  async function reveal() {
    setError("");
    try {
      const r = await fetch(`/api/pastes/${id}`);
      if (r.status === 404) return setStatus("notfound");
      if (!r.ok) throw new Error("server");
      const data = await r.json();
      setPaste(await decryptPaste(data, key));
      setStatus("done");
    } catch (e) {
      setError(e.name === "OperationError" ? "Wrong key, or the data was altered." : "Could not read this paste.");
    }
  }

  if (!hasCrypto()) return <p>This page needs HTTPS (or localhost) because it uses the Web Crypto API.</p>;
  if (status === "loading") return <p>Loading…</p>;
  if (status === "error") return <p className="err">Could not reach the server.</p>;
  if (status === "notfound") return <p>This paste does not exist, has expired, or was already read.</p>;
  if (!KEY_RE.test(key)) return <p className="err">This link is missing its decryption key (the part after #).</p>;

  if (status === "done") {
    const html = highlight(paste.text, paste.lang);
    return html
      ? <pre><code className="hljs" dangerouslySetInnerHTML={{ __html: html }} /></pre>
      : <pre>{paste.text}</pre>;
  }

  return (
    <div>
      {meta.burn && <p className="warn">This paste self-destructs once revealed. Refreshing afterwards will not bring it back.</p>}
      <button onClick={reveal}>Reveal paste</button>
      {error && <p className="err">{error}</p>}
    </div>
  );
}