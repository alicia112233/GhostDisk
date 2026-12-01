/**
 * How sectors are laid out on printed A4 sheets. Layout only: which sheet a
 * sector is printed on never affects decoding, because every sector carries
 * its own index and the full disk header.
 */

/** 6 columns x 5 rows. More than this and the codes get too small to scan from 15 cm. */
export const SECTORS_PER_SHEET = 30;

export function gridColumns(n: number): number {
  if (n <= 9) return 3;
  if (n <= 16) return 4;
  if (n <= 25) return 5;
  return 6;
}

/**
 * Split sector indices 0..total-1 into consecutive sheets of at most `perSheet`.
 * Sheets are balanced (31 sectors become 16 + 15, not 30 + 1) so every sheet
 * prints codes at a similar, readable size.
 */
export function planSheets(total: number, perSheet = SECTORS_PER_SHEET): number[][] {
  if (!Number.isInteger(total) || total < 0) throw new RangeError('total must be a non-negative integer');
  if (!Number.isInteger(perSheet) || perSheet < 1) throw new RangeError('perSheet must be a positive integer');
  if (total === 0) return [];
  const count = Math.ceil(total / perSheet);
  const base = Math.floor(total / count);
  const extra = total % count;
  const sheets: number[][] = [];
  let next = 0;
  for (let s = 0; s < count; s++) {
    const size = base + (s < extra ? 1 : 0);
    sheets.push(Array.from({ length: size }, (_, i) => next + i));
    next += size;
  }
  return sheets;
}

/** Largest number of sectors on any one sheet: what you lose if a whole sheet goes missing. */
export function largestSheet(sheets: number[][]): number {
  return sheets.reduce((max, s) => Math.max(max, s.length), 0);
}

export function sectorLabel(index: number, k: number): string {
  return index >= k ? `P${index - k + 1}` : `D${index + 1}`;
}
