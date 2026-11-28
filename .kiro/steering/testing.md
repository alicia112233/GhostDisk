---
inclusion: auto
name: testing
description: How GhostDisk is tested with Vitest, fast-check property-based tests and Playwright. Use when writing or fixing tests.
---

# Testing strategy

| Layer | Tool | Where | What it proves |
|---|---|---|---|
| Field math, Base45, CRC | Vitest + fast-check | `src/core/__tests__/primitives.test.ts` | Algebraic laws, RFC vectors, bit-flip detection |
| Erasure code | fast-check | `erasure.test.ts` | Any k of k+m shards rebuild; fewer is refused |
| Codec contract | fast-check | `codec.test.ts` | Properties P1-P8 over random packs and random damage |
| Schema | fast-check | `pack.test.ts` | Validator is idempotent, strips unknown fields, rejects bad input |
| Studio parsing | fast-check | `src/views/studio/lineFormat.test.ts` | Line editor round-trips and always yields valid ids |
| Product flows | Playwright | `e2e/resurrection.spec.ts` | Tear, scan, resurrect, open, persist checklist, search |
| Optical path | Playwright | `e2e/optical.spec.ts` | Real QR PNGs decoded by ZXing in Chromium |
| Offline + responsive | Playwright | `e2e/offline.spec.ts` | Works with network off; no overflow at desktop and Pixel 7 sizes |

## Conventions
- Generators live in `src/core/__tests__/arbitraries.ts`. Reuse `packArb` rather than writing new pack generators.
- fast-check callbacks use block bodies (`(x) => { expect(...) }`). An expression body returns the matcher result,
  which fast-check can treat as a failed predicate.
- Name property tests `P<n>: <claim>` so they map back to the design doc.
- When a property fails, keep the shrunk counterexample as an explicit example test.
- E2E tests use `/?noboot` to skip the boot animation.
