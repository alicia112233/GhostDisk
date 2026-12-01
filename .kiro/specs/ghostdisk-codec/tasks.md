# Implementation Plan: GhostDisk codec and Resurrection Mode

## Overview

This plan builds the GhostDisk codec from the bottom up: field arithmetic, the erasure code, the pack schema, the
sector frame, then the codec that ties them together. Browser adapters, screens and the PWA shell come after the
core is proven by property-based tests. Every task traces to requirements in `requirements.md` and, for core work,
to correctness properties P1-P8 in `design.md`.

All tasks are implemented and verified: 61 unit/property tests and 20 Playwright tests across the desktop and Pixel 7
projects. Task 9 records changes made after the first pass. Task 10 (multi-sheet disks and Beam) was optional and is done.
Task 11 records fixes and features found while recording the demo video.

## Tasks

- [x] 1. Field and integrity primitives
  - [x] 1.1 Implement GF(2^8) log/exp tables, `mul`, `inv`, `div`, `mulAddInto` and `invertMatrix` in `src/core/gf256.ts`
    - _Requirements: 3.1_
  - [x] 1.2 Implement CRC-32 (IEEE, reflected) with the standard `123456789` check value in `src/core/crc32.ts`
    - _Requirements: 4.1, 4.2_
  - [x] 1.3 Implement Base45 encode/decode per RFC 9285 in `src/core/base45.ts`, rejecting invalid characters and out-of-range triplets
    - _Requirements: 1.3, 4.1_
  - [x] 1.4 Write property tests in `src/core/__tests__/primitives.test.ts`: field laws, matrix inverse, single-bit-flip detection, RFC 9285 vectors, Base45 round trip
    - _Requirements: 1.3, 4.1_

- [x] 2. Erasure code
  - [x] 2.1 Implement systematic Cauchy encoding rows and `encodeParity` in `src/core/erasure.ts`
    - _Requirements: 1.2_
  - [x] 2.2 Implement `reconstructData` that rebuilds all k data shards from any k available shards and throws `ErasureError` when fewer are present
    - _Requirements: 3.1, 3.2_
  - [x] 2.3 Write property tests in `src/core/__tests__/erasure.test.ts`: any k of k+m shards rebuild exactly; k-1 shards are refused
    - _Requirements: 3.1, 3.2_

- [x] 3. Pack schema
  - [x] 3.1 Define GhostPack types and implement `validatePack` in `src/core/pack.ts` with `LIMITS`, id rules, duplicate-id checks and unknown-field stripping
    - _Requirements: 1.6, 4.4_
  - [x] 3.2 Implement `blockText` for offline search across every block type
    - _Requirements: 5.2_
  - [x] 3.3 Write the `packArb` generator in `src/core/__tests__/arbitraries.ts` covering every block type and unicode text
    - _Requirements: 1.1, 4.4_
  - [x] 3.4 Write tests in `src/core/__tests__/pack.test.ts`: validation is idempotent, survives a JSON round trip, strips injected fields, rejects bad input
    - _Requirements: 1.6, 4.4_

- [x] 4. Sector frame
  - [x] 4.1 Implement the v1 byte layout with `serializeFrame` and `parseFrame` in `src/core/frame.ts`, including frame CRC and header range validation
    - _Requirements: 1.3, 4.1_
  - [x] 4.2 Implement `sameDisk` so sectors with a matching disk id but disagreeing parameters are rejected
    - _Requirements: 2.4, 4.1_

- [x] 5. Codec
  - [x] 5.1 Implement `planShards`, `encodeBytes` and `encodePack` in `src/core/codec.ts` with a deterministic disk id and `CapacityError` above 255 sectors
    - _Requirements: 1.1, 1.2, 1.4, 1.5_
  - [x] 5.2 Implement `DiskAssembler` (`push`, `state`, `recover`, `reset`) with duplicate, foreign and non-GhostDisk handling
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  - [x] 5.3 Verify payload CRC, zero padding, inflate, strict UTF-8 and schema on recovery, throwing `IntegrityError` on any failure
    - _Requirements: 3.2, 4.2, 4.3_
  - [x] 5.4 Regenerate the full original frame set after recovery and report resurrected indices
    - _Requirements: 3.3, 3.4_
  - [x] 5.5 Write properties P1-P8 in `src/core/__tests__/codec.test.ts` (round trip, order, resurrection, refusal, damage and forgery, idempotence, isolation, reprint)
    - _Requirements: 1.1, 1.4, 2.1, 2.2, 2.4, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3_

- [x] 6. Browser adapters
  - [x] 6.1 Implement the IndexedDB Disk Library and checklist progress store in `src/lib/db.ts` and `src/lib/library.ts`
    - _Requirements: 5.1, 5.3_
  - [x] 6.2 Implement camera scanning in `src/lib/scanner.ts`: native `BarcodeDetector`, ZXing fallback with rotating crops, clear errors when the camera is unavailable or denied
    - _Requirements: 2.1, 2.3_
  - [x] 6.3 Implement photo scanning with a multi-crop sweep that stops once every sector is read
    - _Requirements: 2.1_
  - [x] 6.4 Implement QR rendering to SVG (`src/lib/qr.ts`, `src/components/QrCode.tsx`) and A4 PNG export (`src/lib/sheetPng.ts`)
    - _Requirements: 1.3_

- [x] 7. Screens
  - [x] 7.1 Build the boot screen and top bar with online/offline badge (`src/components/BootScreen.tsx`, `TopBar.tsx`)
    - _Requirements: 5.5_
  - [x] 7.2 Build the Disk Library view with delete and reprint actions (`src/views/Library.tsx`)
    - _Requirements: 5.1_
  - [x] 7.3 Build the Studio: form and JSON editor, templates, redundancy picker, print, PNG export, virtual tear and simulated scan (`src/views/Studio.tsx`, `src/views/studio/`)
    - _Requirements: 1.2, 1.6, 3.1_
  - [x] 7.4 Write property tests for the Studio line format in `src/views/studio/lineFormat.test.ts`
    - _Requirements: 1.6_
  - [x] 7.5 Build the Scanner: sector grid, scan log, rejected/foreign reporting, resurrection animation (`src/views/Scanner.tsx`, `src/components/SectorGrid.tsx`)
    - _Requirements: 2.4, 2.5, 3.2, 3.4_
  - [x] 7.6 Build the offline runtime: pages, all block types, language switch, search, persistent checklists (`src/views/Runtime.tsx`, `src/views/runtime/Blocks.tsx`)
    - _Requirements: 5.2, 5.3, 5.4_
  - [x] 7.7 Build the reprint view from stored pristine frames (`src/views/PrintView.tsx`)
    - _Requirements: 3.3_

- [x] 8. PWA and end-to-end verification
  - [x] 8.1 Configure the service worker precache, manifest, generated icons (`scripts/gen-icons.mjs`) and bundled VT323 font in `vite.config.ts`
    - _Requirements: 5.5_
  - [x] 8.2 Write `e2e/resurrection.spec.ts`: tear, go offline, resurrect, open, persist checklist across reload, search; and refusal at m+1 missing
    - _Requirements: 3.1, 3.2, 5.2, 5.3_
  - [x] 8.3 Write `e2e/optical.spec.ts`: real QR PNGs decoded by ZXing with a third missing; an ordinary URL QR is ignored
    - _Requirements: 2.1, 2.3, 3.1_
  - [x] 8.4 Write `e2e/offline.spec.ts`: offline reload served by the service worker; no horizontal overflow on desktop and Pixel 7
    - _Requirements: 5.5_
  - [x] 8.5 Write `scripts/offline-guard.mjs` that fails on runtime network calls or remote assets in `src/`
    - _Requirements: 5.5_

- [x] 9. Post-review changes
  - [x] 9.1 Lazy-load the Scanner view in `src/App.tsx` so ZXing is split into its own precached chunk
    - _Requirements: 5.5_
  - [x] 9.2 Raise Library action buttons to a 40px minimum touch target
    - _Requirements: 5.2_
  - [x] 9.3 Add an opt-in `--mode https` to `vite.config.ts` (`@vitejs/plugin-basic-ssl`, `host: true`) with `dev:https` and `preview:https` scripts so phone cameras work on the LAN
    - _Requirements: 2.1, 5.5_

- [x]* 10. Multi-sheet disks and Beam (optional)
  - [x]* 10.1 Split packs that exceed one sheet across several A4 pages, with page numbers on each sector label (`src/lib/sheetLayout.ts`, `DiskSheets` in `src/components/DiskSheet.tsx`, per-sheet PNGs in `src/lib/sheetPng.ts`, one A4 page per sheet via print CSS in `src/index.css` and `src/views/PrintView.tsx`). Studio warns when a whole lost sheet exceeds m and can tear off a whole sheet. The `CapacityError` above 255 sectors stays: that is the GF(256) limit of the v1 format, not a page limit.
    - _Requirements: 1.1, 1.5, 3.1_
  - [x]* 10.2 Add a "Beam" mode (`#/beam/<id>`, `src/views/Beam.tsx`) that cycles a library disk's sectors on screen every 600 ms, with pause/step controls, a screen wake lock, and whole-pixel modules with a 4-module quiet zone (new `quiet` and `moduleSize` props on `src/components/QrCode.tsx`); link to it from the runtime header in `src/views/Runtime.tsx`
    - _Requirements: 2.1, 3.3_
  - [x]* 10.3 Write property and e2e tests for 10.1 and 10.2 (`src/lib/sheetLayout.test.ts`, `e2e/multisheet.spec.ts`, `e2e/beam.spec.ts`; beam and print routes added to `e2e/offline.spec.ts`)
    - _Requirements: 1.5, 2.1, 3.3_

- [x] 11. Impact, accessibility and camera robustness (found while recording the demo)
  - [x] 11.1 Add an "Emergency go-sheet" template (`EMERGENCY_PACK` in `src/core/templates.ts`): shelters, go-bag checklist, first aid, contacts, English and Spanish. The existing template tests check it validates and fits on one sheet (9 data + 5 parity).
    - _Requirements: 1.1, 5.2, 5.4_
  - [x] 11.2 Add "Read aloud" to the runtime (`src/lib/speech.ts`, `src/views/Runtime.tsx`): `speakableText` strips markdown and bullets; `pickLocalVoice` only ever returns `localService` voices so speech never needs the network; the control is hidden when no on-device voice speaks the page language; speech stops when the page or language changes. Tests in `src/lib/speech.test.ts`.
    - _Requirements: 5.6_
  - [x] 11.3 Fix a camera race in `startCamera` / `Viewfinder`: when the effect re-ran (React StrictMode in dev, or switching Camera/Photo quickly) a cancelled `getUserMedia` could resolve after the live one, overwrite `video.srcObject` and then clear it in `stop()`, leaving a black viewfinder. `startCamera` now takes an `AbortSignal` and never touches the `<video>` once aborted, and `stop()` only detaches its own stream.
    - _Requirements: 2.1_
  - [x] 11.4 ZXing camera sweep: try a square centre crop (60% of the short side) on every other tick. People aim at the code they want, and a QR-shaped crop keeps neighbouring codes' finder patterns out. On a simulated hand-held sweep of a torn 14-sector sheet, the reader went from stalling at 5–8 sectors to reading all 9 survivors in about 7 s, three runs out of three.
    - _Requirements: 2.1, 2.5_
  - [x] 11.5 Runtime header: let long disk titles wrap to two lines on phones instead of truncating ("Riverside F…"); redraw the ghost `PixelFloppy` as a translucent dashed disk instead of an empty dashed square.
    - _Requirements: 5.2_

## Notes

- Tasks marked `*` are optional and are skipped by "Run all tasks".
- Core tasks follow test-first: write the property in `src/core/__tests__`, see it fail, then implement.
- The `core-roundtrip` hook runs `npx vitest run src/core` on every save in `src/core`; `task-verify` runs typecheck and unit tests after each task.
- `npm run verify` is the final gate: offline guard, typecheck, unit tests and Playwright.
- Dependency maintenance (the `workbox-build` glob override), the GitHub Pages deploy workflow and the MCP config are not tracked here because they are not coding tasks in this spec.
- Under parallel load the mobile Playwright project can fail while writing trace files (`ENOENT ... .trace`). Rerunning the affected specs passes; this is a test-harness issue, not a product failure.

## Task Dependency Graph

```mermaid
flowchart TD
  T1[1. Primitives] --> T2[2. Erasure code]
  T1 --> T4[4. Sector frame]
  T3[3. Pack schema] --> T5[5. Codec]
  T2 --> T5
  T4 --> T5
  T5 --> T6[6. Browser adapters]
  T3 --> T7
  T6 --> T7[7. Screens]
  T7 --> T8[8. PWA and e2e]
  T8 --> T9[9. Post-review changes]
  T5 --> T10[10. Multi-sheet and Beam]
  T7 --> T10
  T8 --> T11[11. Impact, accessibility, camera]
  T10 --> T11
```

```json
{
  "waves": [
    { "id": 1, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 2, "tasks": ["1.4", "2.1"] },
    { "id": 3, "tasks": ["2.2"] },
    { "id": 4, "tasks": ["2.3", "3.1"] },
    { "id": 5, "tasks": ["3.2", "3.3"] },
    { "id": 6, "tasks": ["3.4", "4.1"] },
    { "id": 7, "tasks": ["4.2"] },
    { "id": 8, "tasks": ["5.1"] },
    { "id": 9, "tasks": ["5.2"] },
    { "id": 10, "tasks": ["5.3", "5.4"] },
    { "id": 11, "tasks": ["5.5", "6.1", "6.2", "6.3", "6.4"] },
    { "id": 12, "tasks": ["7.1", "7.2", "7.3"] },
    { "id": 13, "tasks": ["7.4", "7.5", "7.6", "7.7"] },
    { "id": 14, "tasks": ["8.1"] },
    { "id": 15, "tasks": ["8.2", "8.3", "8.4", "8.5"] },
    { "id": 16, "tasks": ["9.1", "9.2", "9.3"] },
    { "id": 17, "tasks": ["10.1", "10.2"] },
    { "id": 18, "tasks": ["10.3"] },
    { "id": 19, "tasks": ["11.1", "11.2", "11.3", "11.4", "11.5"] }
  ]
}
```
