import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { Base45Error, decodeBase45, encodeBase45 } from '../base45';
import { crc32 } from '../crc32';
import { div, inv, invertMatrix, mul } from '../gf256';

const byte = fc.integer({ min: 0, max: 255 });
const nonZero = fc.integer({ min: 1, max: 255 });

describe('GF(256)', () => {
  it('multiplication is commutative and associative', () => {
    fc.assert(
      fc.property(byte, byte, byte, (a, b, c) => {
        expect(mul(a, b)).toBe(mul(b, a));
        expect(mul(mul(a, b), c)).toBe(mul(a, mul(b, c)));
      }),
    );
  });

  it('multiplication distributes over addition (xor)', () => {
    fc.assert(
      fc.property(byte, byte, byte, (a, b, c) => {
        expect(mul(a, b ^ c)).toBe(mul(a, b) ^ mul(a, c));
      }),
    );
  });

  it('every non-zero element has an inverse', () => {
    for (let a = 1; a < 256; a++) expect(mul(a, inv(a))).toBe(1);
  });

  it('division undoes multiplication', () => {
    fc.assert(
      fc.property(byte, nonZero, (a, b) => {
        expect(div(mul(a, b), b)).toBe(a);
      }),
    );
  });

  it('matrix inverse times matrix is the identity', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 6 }), fc.integer(), (n, seed) => {
        // Vandermonde with distinct non-zero nodes is always invertible.
        const nodes = Array.from({ length: n }, (_, i) => ((seed >>> 0) % 200) + i + 1);
        const m = nodes.map((x) => Array.from({ length: n }, (_, j) => {
          let p = 1;
          for (let t = 0; t < j; t++) p = mul(p, x);
          return p;
        }));
        const mi = invertMatrix(m);
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            let s = 0;
            for (let t = 0; t < n; t++) s ^= mul(m[i][t], mi[t][j]);
            expect(s).toBe(i === j ? 1 : 0);
          }
        }
      }),
    );
  });
});

describe('CRC-32', () => {
  it('matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('detects every single-bit flip', () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 1, maxLength: 200 }), fc.nat(), fc.integer({ min: 0, max: 7 }), (data, pos, bit) => {
        const flipped = Uint8Array.from(data);
        flipped[pos % data.length] ^= 1 << bit;
        expect(crc32(flipped)).not.toBe(crc32(data));
      }),
    );
  });
});

describe('Base45 (RFC 9285)', () => {
  const enc = (s: string) => encodeBase45(new TextEncoder().encode(s));

  it('matches RFC test vectors', () => {
    expect(enc('AB')).toBe('BB8');
    expect(enc('Hello!!')).toBe('%69 VD92EX0');
    expect(enc('base-45')).toBe('UJCLQE7W581');
    expect(new TextDecoder().decode(decodeBase45('QED8WEX0'))).toBe('ietf!');
  });

  it('round-trips any bytes', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 500 }), (b) => {
        expect(decodeBase45(encodeBase45(b))).toEqual(b);
      }),
    );
  });

  it('rejects invalid input instead of guessing', () => {
    expect(() => decodeBase45('GGW')).toThrow(Base45Error); // 65535 < value
    expect(() => decodeBase45('A')).toThrow(Base45Error);
    expect(() => decodeBase45('ab')).toThrow(Base45Error);
  });
});
