# Zero-Knowledge Pastebin

Share text and code without the server ever seeing it. The browser encrypts each paste with AES-GCM (Web Crypto API) before upload, and the decryption key lives only in the link's `#fragment`, which browsers never send to the server. The server stores only ciphertext, the IV and expiry settings.

## Features

- Client-side AES-GCM encryption (256-bit key, fresh 12-byte IV per paste)
- Shareable link `/p/:id#key`; the key never reaches the server
- Expiry after 10 minutes, 1 hour or 1 day
- Burn after reading, done as one atomic `DELETE ... RETURNING`, so two simultaneous readers can never both get the paste
- Syntax highlighting; the language is stored inside the encrypted payload
- Rate limiting, input validation, security headers

## API

| Method | Path | What it does |
| --- | --- | --- |
| POST | `/api/pastes` | Create. Body: `ciphertext`, `iv` (base64url), `expiresInSeconds` (600, 3600 or 86400), `burn`. Returns `{id}` |
| GET | `/api/pastes/:id/meta` | Read-only: `{burn}`, so the page can warn before opening |
| POST | `/api/pastes/:id/open` | Returns `{ciphertext, iv}`; deletes burn pastes in the same statement |

Opening is a POST because it can delete data: link previewers and prefetchers send GET requests freely. Missing, expired and already-read pastes all return the same 404.

## Run locally

Needs Node 22.12+ and a Postgres database (a free [Neon](https://neon.com) project works).

```bash
cp server/.env.example server/.env   # then put your DATABASE_URL in it
npm install --prefix server
npm install --prefix client
npm run dev --prefix server          # API on http://localhost:3000 (creates the table on first start)
npm run dev --prefix client          # app on http://localhost:5173
```

## Deploy (Render)

Create a Web Service from this repo with:

- **Build command:** `npm run build`
- **Start command:** `npm start`
- **Environment variable:** `DATABASE_URL` = your Neon connection string

One service serves both the API and the built React app.

## Limitations

- The server delivers the JavaScript that does the encryption, so a compromised server could serve code that steals keys.
- Anyone with the full link can read the paste.
- The server still sees metadata: paste size, timing and whether burn is on.
