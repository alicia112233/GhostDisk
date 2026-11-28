import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { encodeParity, ErasureError, reconstructData } from '../erasure';
import { subsetArb } from './arbitraries';

const layout = fc
  .record({ k: fc.integer({ min: 1, max: 24 }), m: fc.integer({ min: 0, max: 16 }), size: fc.integer({ min: 1, max: 40 }) })
  .chain(({ k, m, size }) =>
    fc.record({
      k: fc.constant(k),
      m: fc.constant(m),
      data: fc.array(fc.uint8Array({ minLength: size, maxLength: size }), { minLength: k, maxLength: k }),
      keep: subsetArb(k + m, k),
    }),
  );

describe('Cauchy Reed-Solomon erasure code', () => {
  it('Property: any k of k+m shards rebuild the data exactly', () => {
    fc.assert(
      fc.property(layout, ({ k, m, data, keep }) => {
        const all = [...data, ...encodeParity(data, m)];
        const slots = all.map((s, i) => (keep.includes(i) ? s : null));
        expect(reconstructData(slots, k, m)).toEqual(data);
      }),
      { numRuns: 300 },
    );
  });

  it('Property: fewer than k shards is refused, never guessed', () => {
    fc.assert(
      fc.property(layout, ({ k, m, data, keep }) => {
        const all = [...data, ...encodeParity(data, m)];
        const fewer = keep.slice(1);
        const slots = all.map((s, i) => (fewer.includes(i) ? s : null));
        expect(() => reconstructData(slots, k, m)).toThrow(ErasureError);
      }),
    );
  });

  it('is systematic: the first k shards are the data itself', () => {
    const data = [Uint8Array.of(1, 2), Uint8Array.of(3, 4)];
    const parity = encodeParity(data, 2);
    expect(parity).toHaveLength(2);
    expect(reconstructData([data[0], data[1], null, null], 2, 2)).toEqual(data);
  });

  it('rejects parameter combinations beyond GF(256)', () => {
    expect(() => encodeParity([Uint8Array.of(1)], 255)).toThrow(ErasureError);
  });
});
