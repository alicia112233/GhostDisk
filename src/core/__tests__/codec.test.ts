/**
 * The GhostDisk correctness contract (see .kiro/specs/ghostdisk-codec/design.md):
 *   P1 Round trip       decode(encode(pack)) == pack
 *   P2 Order-free       any scan order gives the same result
 *   P3 Resurrection     any <= m missing sectors are recovered
 *   P4 Refusal          > m missing sectors never yields a pack
 *   P5 No silent rot    a damaged sector is rejected; a forged one never yields a wrong pack
 *   P6 Idempotent       re-scanning a sector changes nothing
 *   P7 Isolation        sectors from another disk never contaminate this one
 *   P8 Reprint          recovered frames are identical to the original print
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { decodeBase45, encodeBase45 } from '../base45';
import { CapacityError, DiskAssembler, decodeFrames, encodeBytes, encodePack, IntegrityError } from '../codec';
import { crc32 } from '../crc32';
import { FRAME_PREFIX, HEADER_BYTES, TRAILER_BYTES } from '../frame';
import { validatePack } from '../pack';
import { TEMPLATES } from '../templates';
import { packArb } from './arbitraries';

const optsArb = fc.record({
  redundancy: fc.constantFrom(0.25, 0.5, 1),
  maxShardBytes: fc.integer({ min: 20, max: 200 }),
});

const encodedArb = fc.tuple(packArb, optsArb).map(([pack, opts]) => {
  try {
    return { pack, disk: encodePack(pack, opts) };
  } catch (e) {
    // Random unicode can be incompressible; fall back to larger sectors instead of discarding the case.
    if (!(e instanceof CapacityError)) throw e;
    return { pack, disk: encodePack(pack, { ...opts, maxShardBytes: 4000 }) };
  }
});

function shuffleWith<T>(xs: T[], seed: number): T[] {
  const out = [...xs];
  let s = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

describe('GhostDisk codec properties', () => {
  it('P1: decoded pack equals the original', () => {
    fc.assert(
      fc.property(encodedArb, ({ pack, disk }) => {
        expect(decodeFrames(disk.frames).pack).toEqual(validatePack(pack));
      }),
      { numRuns: 150 },
    );
  });

  it('P2: scan order does not matter', () => {
    fc.assert(
      fc.property(encodedArb, fc.integer(), ({ pack, disk }, seed) => {
        expect(decodeFrames(shuffleWith(disk.frames, seed)).pack).toEqual(validatePack(pack));
      }),
      { numRuns: 100 },
    );
  });

  it('P3: any m torn-off sectors are resurrected', () => {
    fc.assert(
      fc.property(encodedArb, fc.integer(), ({ pack, disk }, seed) => {
        const torn = shuffleWith(disk.frames, seed).slice(disk.m);
        const result = decodeFrames(torn);
        expect(result.pack).toEqual(validatePack(pack));
        expect(result.resurrected).toHaveLength(disk.m);
      }),
      { numRuns: 150 },
    );
  });

  it('P4: more than m missing sectors is refused', () => {
    fc.assert(
      fc.property(encodedArb, fc.integer(), ({ disk }, seed) => {
        const asm = new DiskAssembler();
        shuffleWith(disk.frames, seed).slice(disk.m + 1).forEach((f) => asm.push(f));
        expect(asm.state.canRecover).toBe(false);
        expect(() => asm.recover()).toThrow(IntegrityError);
      }),
      { numRuns: 100 },
    );
  });

  it('P5a: a sector with any changed character is rejected', () => {
    fc.assert(
      fc.property(encodedArb, fc.nat(), fc.nat(), fc.nat(), ({ disk }, fi, ci, delta) => {
        const frame = disk.frames[fi % disk.frames.length];
        const pos = FRAME_PREFIX.length + (ci % (frame.length - FRAME_PREFIX.length));
        const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
        const cur = alphabet.indexOf(frame[pos]);
        const next = alphabet[(cur + 1 + (delta % 44)) % 45];
        const damaged = frame.slice(0, pos) + next + frame.slice(pos + 1);
        const result = new DiskAssembler().push(damaged);
        expect(result.kind).toBe('rejected');
      }),
      { numRuns: 300 },
    );
  });

  it('P5b: a forged sector (valid sector CRC, wrong data) never produces a wrong pack', () => {
    fc.assert(
      fc.property(encodedArb, fc.nat(), fc.nat(), fc.integer({ min: 1, max: 255 }), ({ pack, disk }, fi, bi, xor) => {
        const idx = fi % disk.frames.length;
        const bytes = decodeBase45(disk.frames[idx].slice(FRAME_PREFIX.length));
        const shardLen = bytes.length - HEADER_BYTES - TRAILER_BYTES;
        bytes[HEADER_BYTES + (bi % shardLen)] ^= xor;
        const view = new DataView(bytes.buffer);
        view.setUint32(bytes.length - TRAILER_BYTES, crc32(bytes.subarray(0, bytes.length - TRAILER_BYTES)));
        const forged = [...disk.frames];
        forged[idx] = FRAME_PREFIX + encodeBase45(bytes);
        try {
          expect(decodeFrames(forged).pack).toEqual(validatePack(pack));
        } catch (e) {
          expect(e).toBeInstanceOf(IntegrityError);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('P6: duplicate scans are idempotent', () => {
    fc.assert(
      fc.property(encodedArb, ({ pack, disk }) => {
        const asm = new DiskAssembler();
        for (const f of disk.frames) expect(asm.push(f).kind).toBe('accepted');
        for (const f of disk.frames) expect(asm.push(f).kind).toBe('duplicate');
        expect(asm.state.received).toHaveLength(disk.frames.length);
        expect(asm.recover().pack).toEqual(validatePack(pack));
      }),
      { numRuns: 50 },
    );
  });

  it('P7: sectors from a different disk are isolated', () => {
    fc.assert(
      fc.property(encodedArb, encodedArb, ({ pack, disk }, other) => {
        fc.pre(other.disk.diskId !== disk.diskId);
        const asm = new DiskAssembler();
        asm.push(disk.frames[0]);
        for (const f of other.disk.frames) expect(asm.push(f).kind).toBe('foreign');
        disk.frames.slice(1).forEach((f) => asm.push(f));
        expect(asm.recover().pack).toEqual(validatePack(pack));
      }),
      { numRuns: 50 },
    );
  });

  it('P8: recovered frames reprint the identical disk', () => {
    fc.assert(
      fc.property(encodedArb, fc.integer(), ({ disk }, seed) => {
        const torn = shuffleWith(disk.frames, seed).slice(disk.m);
        expect(decodeFrames(torn).frames).toEqual(disk.frames);
      }),
      { numRuns: 80 },
    );
  });
});

describe('codec examples', () => {
  it.each(TEMPLATES)('template "$label" fits on a single printable sheet', ({ pack }) => {
    const disk = encodePack(pack);
    expect(disk.frames.length).toBeLessThanOrEqual(30);
    expect(disk.m).toBeGreaterThan(0);
    expect(decodeFrames(disk.frames.slice(disk.m)).pack).toEqual(validatePack(pack));
  });

  it('encoding is deterministic', () => {
    const pack = TEMPLATES[0].pack;
    expect(encodePack(pack).frames).toEqual(encodePack(pack).frames);
  });

  it('every sector uses only QR alphanumeric characters', () => {
    const disk = encodePack(TEMPLATES[1].pack);
    for (const f of disk.frames) expect(f).toMatch(/^[0-9A-Z $%*+\-./:]+$/);
  });

  it('bytes that are not a valid pack fail integrity, not silently', () => {
    const disk = encodeBytes(new TextEncoder().encode('just some text, not deflate'));
    expect(() => decodeFrames(disk.frames)).toThrow(IntegrityError);
  });

  it('rejects text that is not a GhostDisk sector', () => {
    const r = new DiskAssembler().push('https://example.com');
    expect(r).toMatchObject({ kind: 'rejected', code: 'not-ghostdisk' });
  });
});
