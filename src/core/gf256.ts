/**
 * Arithmetic in the Galois field GF(2^8) using the primitive polynomial
 * x^8 + x^4 + x^3 + x^2 + 1 (0x11d), the same field used by QR codes.
 *
 * Addition and subtraction are XOR. Multiplication and division use
 * log/antilog tables, so every operation is O(1).
 */

const PRIMITIVE = 0x11d;

export const EXP = new Uint8Array(512);
export const LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= PRIMITIVE;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

export function add(a: number, b: number): number {
  return a ^ b;
}

export function mul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

export function inv(a: number): number {
  if (a === 0) throw new RangeError('GF(256): zero has no inverse');
  return EXP[255 - LOG[a]];
}

export function div(a: number, b: number): number {
  if (b === 0) throw new RangeError('GF(256): division by zero');
  if (a === 0) return 0;
  return EXP[LOG[a] + 255 - LOG[b]];
}

/** dst[i] ^= c * src[i] for every byte. The hot loop of the erasure coder. */
export function mulAddInto(dst: Uint8Array, src: Uint8Array, c: number): void {
  if (c === 0) return;
  if (c === 1) {
    for (let i = 0; i < dst.length; i++) dst[i] ^= src[i];
    return;
  }
  const logC = LOG[c];
  for (let i = 0; i < dst.length; i++) {
    const s = src[i];
    if (s !== 0) dst[i] ^= EXP[LOG[s] + logC];
  }
}

/** Invert a square matrix over GF(256) with Gauss-Jordan elimination. */
export function invertMatrix(matrix: number[][]): number[][] {
  const n = matrix.length;
  const a = matrix.map((row, i) => {
    if (row.length !== n) throw new RangeError('GF(256): matrix must be square');
    const id = new Array<number>(n).fill(0);
    id[i] = 1;
    return [...row, ...id];
  });

  for (let col = 0; col < n; col++) {
    let pivot = col;
    while (pivot < n && a[pivot][col] === 0) pivot++;
    if (pivot === n) throw new RangeError('GF(256): matrix is singular');
    if (pivot !== col) [a[pivot], a[col]] = [a[col], a[pivot]];

    const scale = inv(a[col][col]);
    for (let j = 0; j < 2 * n; j++) a[col][j] = mul(a[col][j], scale);

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = a[row][col];
      if (factor === 0) continue;
      for (let j = 0; j < 2 * n; j++) a[row][j] ^= mul(factor, a[col][j]);
    }
  }
  return a.map((row) => row.slice(n));
}
