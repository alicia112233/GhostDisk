---
inclusion: fileMatch
fileMatchPattern: ["src/core/**"]
---

# Data integrity rules for `src/core`

The codec is the heart of GhostDisk. Its contract is the set of correctness properties P1-P8 in
#[[file:.kiro/specs/ghostdisk-codec/design.md]].

## Non-negotiables
1. **Round trip:** `decodeFrames(encodePack(p).frames).pack` deep-equals `validatePack(p)`.
2. **Order independence:** the assembler must not depend on scan order.
3. **Bounded recovery:** any `m` missing sectors recover; `m + 1` missing never yields a pack.
4. **No silent corruption:** every sector carries a CRC-32; the rebuilt payload is checked against the header CRC,
   padding must be zero, and the result must pass `inflate`, strict UTF-8 and `validatePack`. Any failure throws
   `IntegrityError` or `FrameError`. Never return "best effort" data.
5. **Determinism:** encoding the same pack with the same options yields identical sectors (reprints match).

## Trust boundaries
- `parseFrame` and `validatePack` handle untrusted input from paper. They must reject, not coerce.
- `validatePack` rebuilds objects from known fields only and enforces `LIMITS`. Unknown fields are dropped.
- The UI renders pack text as React text nodes only. Never `dangerouslySetInnerHTML` pack content.

## When you change anything here
- Keep the sector byte layout documented at the top of `frame.ts` in sync. Bump `FRAME_VERSION` for breaking changes.
- Add or update a property in `src/core/__tests__/codec.test.ts` and reference the property id (P1..P8) in the test name.
- Run `npm run test:core`. The `core-roundtrip` hook does this automatically on save.
