---
name: DP Master real eSocial A1 certificate integration
description: How the real (non-simulated) Certificado A1 upload, signing, and eSocial transmission is wired in dp-sistema/api-server — read before touching certificate, XMLDSig, or eSocial transmission code.
---

## Design decisions
- The .pfx file lives in Replit Object Storage (private dir); only `objectPath` is stored on the `companies` row, never the file itself.
- The certificate password is encrypted at rest with AES-256-GCM, key derived via `crypto.scryptSync` from `SESSION_SECRET` (fixed salt) — no separate secret was requested. If `SESSION_SECRET` ever rotates, all stored certificate passwords become undecryptable and must be re-uploaded.
- `node-forge` parses the PKCS#12 file for metadata (CN → titular, notAfter → validade) and extracts PEM cert/key for XML signing.
- `xml-crypto` v6 signs XML (enveloped, RSA-SHA256, C14N) using its object-based `addReference`/`computeSignature` API — this version's API differs from older xml-crypto docs found online.
- Real mTLS SOAP POST via Node's built-in `https.request` with `{ pfx, passphrase }`; `rejectUnauthorized` is left at its default `true` (real TLS verification of the gov server, not disabled).
- Company API responses are sanitized through a single `toCompanyResponse()` helper that strips password/cipher/iv/tag/objectPath and exposes only a derived `certificadoA1Configurado` boolean.
- **Why:** the user explicitly asked for genuine infrastructure (real signing + real mTLS call) even knowing the actual government transmission will fail in this sandbox (no genuine ICP-Brasil cert) — so failures during transmission are expected and must be surfaced as friendly Portuguese errors (event status `erro` + `mensagemErro`), not silently swallowed or faked as success.

## Frontend upload pattern
- Added `lib/object-storage-web` as a stripped-down (no Uppy) package exporting only a plain `useUpload()` hook (presigned-URL flow), because Uppy v5 requires React ≥19 while this monorepo pins React 18 via the pnpm catalog — pulling in Uppy would have required root `pnpm.overrides`. If a full drag-and-drop `ObjectUploader` (Uppy Dashboard) is needed later, that's a bigger lift (peer deps + overrides), not just re-adding the file.
- This package needs `"composite": true` in its tsconfig to be referenced as a TS project reference from other workspace packages (`tsc --build` must be run once after adding it, or the referencing package's typecheck fails with TS6305/TS6306).
