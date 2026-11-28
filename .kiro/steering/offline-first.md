---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.ts", "src/**/*.tsx", "vite.config.ts", "index.html"]
---

# Offline-first rules

GhostDisk's promise is "no internet after the reader is installed". Treat any network dependency as a bug.

- Never call `fetch`, `XMLHttpRequest`, `WebSocket` or `navigator.sendBeacon` from app code.
- Never reference remote URLs for fonts, images, scripts or styles. Bundle them (see `@fontsource/vt323`).
- Every asset type you add must match `workbox.globPatterns` in `vite.config.ts` so it is precached.
- Lazy-loaded chunks are fine: the service worker precaches them at install time.
- Persist user state in IndexedDB (`src/lib/db.ts`) or `localStorage` for small drafts. Never on a server.
- Camera access needs a secure context. Show a clear fallback ("use Photo") when `getUserMedia` is missing or denied.
- The offline e2e (`e2e/offline.spec.ts`) must keep passing. If you add a route, add it to that test.
