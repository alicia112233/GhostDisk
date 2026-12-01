# 👻 GhostDisk: The Internet You Can Print

**Kiroween 2026 · Category: Resurrection**

What if a piece of paper could become an app, without the internet?

GhostDisk brings back the floppy disk as printed paper. A GhostDisk is an A4 sheet of QR "sectors" that holds an
entire interactive app: schedules, checklists, FAQs, contacts, in several languages. Scan it and the app is rebuilt
on your phone. There is no link and no server, and you need no signal once the reader is installed.

**Resurrection Mode:** each disk carries Reed-Solomon parity sectors. Tear off part of the sheet, scan what is left,
and the missing sectors are rebuilt mathematically. Damage beyond the limit is refused, never guessed.

## Why
Most QR codes are links. Links die when the network is down, the venue is crowded, the museum is underground or the
website expires. The worst case is an emergency: in floods, storms and earthquakes, cell towers and power are among
the first things to fail, exactly when people need shelter locations and first-aid steps. GhostDisk puts the
information itself on the paper. It suits emergency go-sheets, school camps, orientation weeks, museums and heritage
sites, community groups and travellers.

## How can it work offline?
Opening a website needs internet, and so does GhostDisk, but only once, to install the reader. After that, the
paper carries the app.

**1. The reader is installed once.** The first visit to the reader downloads it like any website. GhostDisk is a
Progressive Web App: its service worker saves a full copy of the reader on the phone. From then on it opens from that
copy, even in airplane mode, like an app installed from an app store.

**2. The content is in the codes, not behind them.** A normal QR code holds a link, so the phone still has to fetch
the page from a server. GhostDisk's codes hold the data itself (pages, checklists, contacts), compressed and split
across the sheet. Scanning is just reading text from paper, and the phone puts the pieces back together.

```
Normal QR:   paper ──► link ──► internet ──► server ──► content    ✗ fails offline
GhostDisk:   paper ──► content (inside the codes) ──► phone         ✓ no network needed
```

**3. Tearing works because of parity codes.** A disk of k data codes also carries m parity codes calculated from
the data (Reed-Solomon). Any k of the k + m codes rebuild everything, so up to m can be lost. That is arithmetic on
the phone, with no server involved.

**The catch:** the reader has to be opened online at least once before it's needed. In practice organisers share the
reader link ahead of time (when the go-sheet is handed out, or during orientation). Volunteers whose phones already
have it can pass disks on with **Beam**, phone to phone with no network, or a school or council can pre-install it on
shared devices. "No signal" means no signal *at scan time*, which is when the paper is in your hand and the network
is gone.

## Try it in 60 seconds (no printer, no camera)
1. `npm install && npm run dev`, then open http://localhost:5173
2. Go to **Studio**. The "Night Owl Orientation" demo disk is already burned.
3. Press **Rip a strip**, or tap individual codes to tear them off.
4. Press **Scan what's left →** and watch the missing sectors turn purple as they are resurrected.
5. Open the recovered app, tick a checklist item, search "ghost tour", and switch to Spanish.

**The real thing:** print the sheet (A4, 100% scale), cut or tear off up to the "Lose up to N" codes shown on the
label, turn on airplane mode, and scan the rest with **Scan → Camera** on a phone. **Scan → Photo** also accepts
pictures of the sheet.

### Scanning with a phone on the same Wi-Fi
Phone browsers only allow the camera over HTTPS, so there is an opt-in HTTPS mode with a self-signed certificate:

```bash
npm run dev:https       # dev server, https://<your-PC-IP>:5173
npm run preview:https   # production build with the offline service worker, https://<your-PC-IP>:4173
```
1. Use the `Network: https://…` address Vite prints for your Wi-Fi adapter.
2. On the phone, accept the certificate warning once (Chrome: *Advanced → Proceed*; Safari: *Show Details → visit this website*).
3. If the page doesn't load, allow Node.js through Windows Defender Firewall on **private** networks.

Use `preview:https` to test airplane mode: open it once online, then turn the network off and reload.
For judges, or any device that isn't on your network, use the hosted reader at
**https://alicia112233.github.io/GhostDisk/**. Every push to `main` runs the offline guard and unit tests, then
redeploys it ([`.github/workflows/pages.yml`](.github/workflows/pages.yml)). To host it elsewhere, deploy `dist/` to
any static host; set `BASE_PATH=/<repo>/` when it is served from a subpath.

## Features
| Feature | What it does |
|---|---|
| GhostDisk Studio | Form and JSON editor, four templates (orientation, emergency go-sheet, museum, camp), languages, label colour, redundancy level |
| Disk Generator | Prints an A4 sheet of k data + m parity sectors, or exports a PNG |
| Multi-sheet disks | Packs too big for one page span several A4 sheets; Studio warns when losing a whole sheet would exceed m |
| Ghost Scanner | Camera (native `BarcodeDetector` reads many codes per frame; ZXing fallback alternates a square centre crop with quadrant sweeps) or photos |
| Resurrection Mode | Any k of k+m sectors rebuild the disk, in any order |
| Disk Integrity Check | Per-sector CRC-32, payload CRC-32, zero padding, strict inflate, UTF-8 and schema validation |
| Offline Runtime | Pages, schedules, FAQ, contacts, persistent checklists, full-text search, language switch |
| Read aloud | Reads the current page with an on-device voice only (`localService`), so it works offline; hidden when no local voice speaks the page language |
| Beam | Shares a library disk phone to phone by cycling its sectors on screen; the other phone scans them. Nothing leaves the device but light |
| Disk Library | Recovered disks stored in IndexedDB; reprint a pristine copy of a torn disk |
| PWA | Service worker precaches everything; works in airplane mode after the first visit |

## How it works
```
pack JSON → validate → deflate → k data shards → + m Cauchy Reed-Solomon parity shards (GF(2^8))
          → 18-byte header + CRC-32 → Base45 → QR alphanumeric mode → printed sheet
```
- **Erasure code:** a systematic Cauchy Reed-Solomon code written from scratch in `src/core/erasure.ts`. Every square
  submatrix of a Cauchy matrix is invertible, so *any* k sectors suffice.
- **Base45 (RFC 9285):** maps bytes onto the 45-character QR alphanumeric set, which QR stores at 5.5 bits per character.
- **Every sector repeats the header**, so the first code scanned tells the reader the shape of the whole disk.

Full design and the sector byte layout: [`.kiro/specs/ghostdisk-codec/design.md`](.kiro/specs/ghostdisk-codec/design.md).

## Correctness, checked by property-based tests
| Property | Claim |
|---|---|
| P1 | decode(encode(pack)) = pack |
| P2 | Scan order does not matter |
| P3 | Any m missing sectors are resurrected |
| P4 | m + 1 missing sectors is refused |
| P5 | A damaged sector is rejected; a forged one never produces a different pack |
| P6 | Re-scanning is idempotent |
| P7 | Sectors from another disk are isolated |
| P8 | A resurrected disk reprints identically |

## Commands
```bash
npm run dev          # dev server
npm test             # 61 unit + property-based tests (Vitest + fast-check)
npm run test:e2e     # 20 Playwright tests: desktop + Pixel 7, offline, real optical decode, beam, multi-sheet
npm run build        # production PWA in dist/
npm run verify       # offline guard + typecheck + unit + e2e
```
Run `npx playwright install chromium` once before the e2e tests.

## Built with Kiro
See [`docs/KIRO.md`](docs/KIRO.md) for how specs, steering, hooks, custom agents, property-based testing, MCP and
Kiro CLI were used. Everything lives in [`.kiro/`](.kiro).

## Stack
React 19, TypeScript, Tailwind CSS 4, Vite 8, vite-plugin-pwa, IndexedDB (`idb`), `qrcode`, ZXing, pako, Motion,
Vitest, fast-check, Playwright.

## License
[MIT](LICENSE)
