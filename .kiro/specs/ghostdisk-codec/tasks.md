# Implementation plan: GhostDisk codec and Resurrection Mode

- [x] 1. Field and integrity primitives
  - [x] 1.1 GF(2^8) log/exp tables, mul, inv, div, mulAddInto, invertMatrix (`src/core/gf256.ts`)
  - [x] 1.2 CRC-32 with standard check value (`src/core/crc32.ts`)
  - [x] 1.3 Base45 encode/decode per RFC 9285 (`src/core/base45.ts`)
  - [x] 1.4 Property tests: field laws, inverse, bit-flip detection, RFC vectors, Base45 round trip
  - _Requirements: 1.3, 4.1_

- [x] 2. Erasure code
  - [x] 2.1 Systematic Cauchy encoding rows and `encodeParity`
  - [x] 2.2 `reconstructData` from any k shards
  - [x] 2.3 Property: any k of k+m shards rebuild exactly; fewer is refused
  - _Requirements: 3.1, 3.2_

- [x] 3. Pack schema
  - [x] 3.1 GhostPack types and `validatePack` with LIMITS, id rules, unknown-field stripping
  - [x] 3.2 `packArb` generator covering every block type and unicode text
  - [x] 3.3 Properties: idempotent, JSON round trip; example rejections
  - _Requirements: 1.6, 4.4_

- [x] 4. Sector frame
  - [x] 4.1 v1 byte layout, serialize/parse with CRC and header validation
  - [x] 4.2 `sameDisk` consistency check
  - _Requirements: 1.3, 4.1_

- [x] 5. Codec
  - [x] 5.1 `planShards`, `encodeBytes`, `encodePack` (deterministic disk id)
  - [x] 5.2 `DiskAssembler`: push/state/recover/reset, duplicate and foreign handling
  - [x] 5.3 Payload CRC, zero padding, inflate, strict UTF-8, schema checks -> IntegrityError
  - [x] 5.4 Regenerate the full frame set after recovery (reprint)
  - [x] 5.5 Properties P1-P8
  - _Requirements: 1.1-1.5, 2.1-2.4, 3.1-3.4, 4.2, 4.3_

- [x] 6. Browser adapters
  - [x] 6.1 IndexedDB library and checklist progress (`src/lib/db.ts`)
  - [x] 6.2 Camera scanning: native BarcodeDetector, ZXing fallback with crop sweep (`src/lib/scanner.ts`)
  - [x] 6.3 Photo scanning with multi-crop sweep
  - [x] 6.4 QR rendering to SVG and A4 PNG export
  - _Requirements: 2.1, 5.1_

- [x] 7. Screens
  - [x] 7.1 Boot screen, top bar with online/offline badge
  - [x] 7.2 Disk Library
  - [x] 7.3 Studio: form + JSON editor, templates, redundancy, print, PNG, virtual tear
  - [x] 7.4 Scanner: sector grid, scan log, resurrection animation
  - [x] 7.5 Offline runtime: pages, blocks, language switch, search, checklists
  - [x] 7.6 Reprint view
  - _Requirements: 2.5, 3.4, 5.2-5.4_

- [x] 8. PWA and verification
  - [x] 8.1 Service worker precache, manifest, generated icons, bundled font
  - [x] 8.2 E2E: tear -> offline -> resurrect -> open -> persist checklist -> search
  - [x] 8.3 E2E: real QR PNG photos decoded by ZXing with a third missing
  - [x] 8.4 E2E: offline reload; no horizontal overflow on desktop and Pixel 7
  - _Requirements: 5.5_

- [ ]* 9. Stretch
  - [ ]* 9.1 Multi-sheet disks (more than one A4 page)
  - [ ]* 9.2 Share a recovered disk device-to-device by showing its sectors on screen
