---
inclusion: always
---

# Project structure

```
src/
  core/          Pure TypeScript. No DOM, no React, no IndexedDB. Runs in Node tests.
    gf256.ts       Galois field arithmetic
    erasure.ts     Cauchy Reed-Solomon encode / reconstruct
    base45.ts      RFC 9285
    crc32.ts       Integrity checks
    frame.ts       Sector byte layout + parse/serialize (trust boundary)
    pack.ts        GhostPack schema + validator (trust boundary)
    codec.ts       encodePack / DiskAssembler / decodeFrames
    templates.ts   Demo packs
    __tests__/     Property-based tests and arbitraries
  lib/           Browser adapters: db (IndexedDB), scanner (camera/ZXing), qr, router, sheetPng
  components/    Reusable presentational components (PixelFloppy, DiskSheet, SectorGrid, ui)
  views/         One file per route: Library, Studio, Scanner, Runtime, PrintView
e2e/             Playwright specs (desktop + mobile projects)
.kiro/           Specs, steering, hooks, agents, MCP config
```

## Modularity rules
- Dependency direction: `views -> components -> lib -> core`. `core` imports nothing from the others.
- Anything that decides whether data is correct lives in `core` and has a property test.
- Views own state; components take props and stay stateless where practical.
- Routing is hash based (`#/scan`, `#/disk/<ID>`) so it works from any static host and from the offline cache.
