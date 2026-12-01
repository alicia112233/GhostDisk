import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { gridColumns, largestSheet, planSheets, SECTORS_PER_SHEET, sectorLabel } from './sheetLayout';

describe('sheet layout', () => {
  it('Property: every sector is printed exactly once, in order', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 255 }), fc.integer({ min: 1, max: 40 }), (total, per) => {
        const sheets = planSheets(total, per);
        expect(sheets.flat()).toEqual(Array.from({ length: total }, (_, i) => i));
      }),
    );
  });

  it('Property: no sheet exceeds the limit and sheet sizes differ by at most one', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 255 }), fc.integer({ min: 1, max: 40 }), (total, per) => {
        const sheets = planSheets(total, per);
        const sizes = sheets.map((s) => s.length);
        expect(sheets.length).toBe(Math.ceil(total / per));
        expect(Math.max(...sizes)).toBeLessThanOrEqual(per);
        expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
        expect(largestSheet(sheets)).toBe(Math.max(...sizes));
      }),
    );
  });

  it('keeps a small disk on one sheet', () => {
    expect(planSheets(SECTORS_PER_SHEET)).toHaveLength(1);
    expect(planSheets(SECTORS_PER_SHEET + 1).map((s) => s.length)).toEqual([16, 15]);
    expect(planSheets(0)).toEqual([]);
  });

  it('never lays out more columns than fit on A4', () => {
    expect(gridColumns(SECTORS_PER_SHEET)).toBe(6);
    expect(gridColumns(9)).toBe(3);
  });

  it('labels data and parity sectors', () => {
    expect(sectorLabel(0, 4)).toBe('D1');
    expect(sectorLabel(4, 4)).toBe('P1');
  });

  it('rejects nonsense input', () => {
    expect(() => planSheets(-1)).toThrow(RangeError);
    expect(() => planSheets(3, 0)).toThrow(RangeError);
  });
});
