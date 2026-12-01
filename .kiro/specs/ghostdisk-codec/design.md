# Design: GhostDisk codec and Resurrection Mode

## Overview

```mermaid
flowchart LR
  A[GhostPack JSON] -->|validatePack| B[UTF-8]
  B -->|deflate 9| C[payload]
  C -->|split + zero pad| D[k data shards]
  D -->|Cauchy RS GF256| E[m parity shards]
  D & E -->|header + CRC32 + Base45| F[k+m sectors / QR]
  F -->|scan any order| G[DiskAssembler]
  G -->|any k shards -> invert k x k| H[data shards]
  H -->|CRC, padding, inflate, UTF-8, schema| I[verified pack]
```

## Key decisions

| Decision | Choice | Alternatives considered | Why |
|---|---|---|---|
| Erasure code | Systematic Cauchy Reed-Solomon over GF(2^8), written in-house | Fountain/LT codes; npm RS libs; QR ECC only | Any k of k+m shards always suffice (MDS), deterministic, ~150 lines, no dependency. QR ECC only fixes damage *inside* one code, not a missing code. |
| Text encoding | Base45 + QR alphanumeric mode | Byte mode with binary; Base64 | Alphanumeric packs 5.5 bits/char; Base45 overhead is 1.5x, net ~1.03x versus raw bytes, and avoids byte-mode reader bugs. |
| Compression | pako deflate level 9 | Brotli (no sync browser API), none | JSON compresses 3-5x; deflate is everywhere. |
| Integrity | CRC-32 per sector + CRC-32 of payload + structural checks | SHA-256 | Threat model is damage, not adversaries. CRC catches all single-bit and burst errors under 32 bits; later checks catch the rest. |
| Shard size | 150 bytes default, min 4 data sectors | Larger codes | ~250 char sectors give QR version ~10-12 at ECC M, readable from 15 cm on A4 at 5 per row. |
| Disk id | CRC-32 of payload (different seed) mixed with k, m, shardSize | Random | Deterministic, so reprints match. |

## Sector format (v1)
Big-endian bytes, then Base45, prefixed with `GD1:`. See `src/core/frame.ts`.

| Offset | Size | Field |
|---|---|---|
| 0 | 1 | version = 1 |
| 1 | 4 | diskId |
| 5 | 1 | index (0..k-1 data, k..k+m-1 parity) |
| 6 | 1 | k |
| 7 | 1 | m |
| 8 | 2 | shardSize |
| 10 | 4 | payloadLength |
| 14 | 4 | payloadCrc |
| 18 | shardSize | shard |
| end-4 | 4 | CRC-32 of all preceding bytes |

Every sector repeats the whole header, so any single sector tells the reader the disk's shape.

## Erasure code
Encoding matrix rows: identity for r < k; for r >= k, `C[r][j] = 1 / (r XOR j)` in GF(2^8).
Because x_r = r (r >= k) and y_j = j (j < k) are distinct elements, `r XOR j` is never 0 and every
square submatrix is a Cauchy matrix, hence invertible. Reconstruction picks the first k available rows,
inverts that k x k matrix with Gauss-Jordan and multiplies.

## Components
- `gf256.ts`: log/exp tables, `mul`, `inv`, `mulAddInto`, `invertMatrix`.
- `erasure.ts`: `encodeParity`, `reconstructData`.
- `frame.ts`: `serializeFrame`, `parseFrame` (trust boundary), `sameDisk`.
- `pack.ts`: `validatePack` (trust boundary, rebuilds objects, enforces `LIMITS`), `blockText`.
- `codec.ts`: `planShards`, `encodePack`, `DiskAssembler`, `decodeFrames`, `IntegrityError`, `CapacityError`.

## Correctness properties
Each is a fast-check property in `src/core/__tests__/codec.test.ts`, run over random packs (unicode, all
block types), random redundancy (0.25, 0.5, 1) and random shard sizes (20-200 bytes).

| Id | Property | Validates |
|---|---|---|
| P1 | For any pack p, `decodeFrames(encodePack(p).frames).pack` equals `validatePack(p)` | 1.1, 1.3 |
| P2 | For any pack and any permutation of its sectors, decoding gives the same pack | 2.1 |
| P3 | For any pack and any m sectors removed, decoding gives the same pack and reports m resurrected | 3.1, 3.4 |
| P4 | For any pack and any m+1 sectors removed, `canRecover` is false and `recover()` throws IntegrityError | 3.2 |
| P5a | For any sector and any single changed character, the sector is rejected | 4.1 |
| P5b | For any sector whose shard is altered and re-checksummed (a forgery), decoding either returns the original pack or throws IntegrityError, never a different pack | 4.2, 4.3 |
| P6 | Pushing every sector twice changes nothing | 2.2 |
| P7 | Sectors of another disk are reported as foreign and do not affect recovery | 2.4 |
| P8 | Frames regenerated after resurrection equal the originally printed frames | 1.4, 3.3 |

Supporting properties: GF(256) field laws and matrix inverse (`primitives.test.ts`), MDS property of the
erasure code for k <= 24, m <= 16 (`erasure.test.ts`), validator idempotence and JSON round trip (`pack.test.ts`).

## Error handling
| Situation | Result | UI |
|---|---|---|
| Ordinary QR in view | `rejected / not-ghostdisk` | Ignored quietly |
| Damaged sector | `rejected / bad-crc` | Log line in `blood` |
| Other disk | `foreign` | Log line in `amber` |
| Too few sectors | `canRecover = false` | "N more needed", button disabled |
| Payload check fails | `IntegrityError` | Alert, nothing stored |

## Multi-sheet disks and Beam
Both are layout over the unchanged v1 sector format. Decoding never depends on which sheet or screen a sector came from.
- Sheets: `planSheets` (`src/lib/sheetLayout.ts`) splits sectors into balanced sheets of at most 30 (6 x 5). Because the
  code is MDS, losing a whole sheet is survivable exactly when its sector count is at most m; the Studio states this.
- Beam (`#/beam/<id>`): shows one sector at a time, 600 ms each (under 3 changes per second), whole pixels per module and
  a 4-module quiet zone for screen-to-camera reading. Pause and step controls satisfy WCAG 2.2.2.

## Testing strategy
See `.kiro/steering/testing.md`. Unit/property tests run on every core save via the `core-roundtrip` hook.
Playwright covers the tear-and-resurrect flow, real optical decode of QR PNGs, offline reload and layout at desktop and mobile sizes.
