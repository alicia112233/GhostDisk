---
inclusion: always
---

# Tech stack and commands

- React 19 + TypeScript (strict) + Tailwind CSS v4, built by Vite 8
- PWA via vite-plugin-pwa (Workbox `generateSW`, precache everything, `autoUpdate`)
- IndexedDB through `idb` for the Disk Library and checklist progress
- `qrcode` to render sectors, `@zxing/browser` + native `BarcodeDetector` to read them
- `pako` (deflate level 9) for compression
- Erasure coding: our own Cauchy Reed-Solomon over GF(2^8) in `src/core/erasure.ts` (no dependency)
- Base45 (RFC 9285) so sectors use QR alphanumeric mode
- `motion` for animation, `@fontsource/vt323` for the bundled pixel font (no CDN fonts)
- Tests: Vitest + fast-check (property-based), Playwright (e2e, offline, optical, responsive)

## Commands
| Task | Command |
|---|---|
| Dev server | `npm run dev` |
| Core property tests | `npm run test:core` |
| All unit tests | `npm test` |
| Typecheck | `npm run typecheck` |
| Production build | `npm run build` |
| E2E (builds + previews) | `npm run test:e2e` |
| Everything | `npm run verify` |

## Rules
- No runtime network calls. No CDN assets. No analytics.
- Do not add a dependency for something `src/core` already does.
- New dependencies must work offline and be precached.
