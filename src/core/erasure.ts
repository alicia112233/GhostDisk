/**
 * Systematic Reed-Solomon erasure code built on a Cauchy matrix.
 *
 * The encoding matrix is [I_k ; C] where C is an m x k Cauchy matrix with
 * C[i][j] = 1 / (x_i + y_j), x_i = k + i and y_j = j. Every square submatrix
 * of a Cauchy matrix is invertible, so ANY k of the k + m shards are enough
 * to rebuild the original k data shards. Shard positions do not matter.
 */
import { inv, invertMatrix, mulAddInto } from './gf256';

export const MAX_TOTAL_SHARDS = 255;

export class ErasureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErasureError';
  }
}

function checkParams(k: number, m: number): void {
  if (!Number.isInteger(k) || k < 1) throw new ErasureError(`data shard count must be >= 1 (got ${k})`);
  if (!Number.isInteger(m) || m < 0) throw new ErasureError(`parity shard count must be >= 0 (got ${m})`);
  if (k + m > MAX_TOTAL_SHARDS) throw new ErasureError(`too many shards: ${k + m} > ${MAX_TOTAL_SHARDS}`);
}

/** Row `r` of the (k+m) x k encoding matrix. */
export function encodingRow(r: number, k: number): number[] {
  if (r < k) {
    const row = new Array<number>(k).fill(0);
    row[r] = 1;
    return row;
  }
  const x = r; // x_i = k + i, which equals the row index
  const row = new Array<number>(k);
  for (let j = 0; j < k; j++) row[j] = inv(x ^ j);
  return row;
}

/** Compute m parity shards for k equally sized data shards. */
export function encodeParity(data: Uint8Array[], m: number): Uint8Array[] {
  const k = data.length;
  checkParams(k, m);
  const size = data[0].length;
  for (const shard of data) {
    if (shard.length !== size) throw new ErasureError('all data shards must have the same length');
  }
  const parity: Uint8Array[] = [];
  for (let i = 0; i < m; i++) {
    const row = encodingRow(k + i, k);
    const out = new Uint8Array(size);
    for (let j = 0; j < k; j++) mulAddInto(out, data[j], row[j]);
    parity.push(out);
  }
  return parity;
}

/**
 * Rebuild all k data shards from any k available shards.
 * `shards` has length k + m; missing shards are `null`.
 */
export function reconstructData(shards: ReadonlyArray<Uint8Array | null>, k: number, m: number): Uint8Array[] {
  checkParams(k, m);
  if (shards.length !== k + m) throw new ErasureError(`expected ${k + m} shard slots, got ${shards.length}`);

  const available: number[] = [];
  let size = -1;
  shards.forEach((s, i) => {
    if (!s) return;
    if (size === -1) size = s.length;
    else if (s.length !== size) throw new ErasureError('available shards have different lengths');
    available.push(i);
  });
  if (available.length < k) {
    throw new ErasureError(`not enough shards: have ${available.length}, need ${k}`);
  }

  // Fast path: every data shard survived.
  if (available.slice(0, k).every((idx, j) => idx === j)) {
    return shards.slice(0, k).map((s) => Uint8Array.from(s!));
  }

  // Prefer surviving data shards (identity rows) to keep the matrix sparse.
  const chosen = available.slice(0, k);
  const sub = chosen.map((r) => encodingRow(r, k));
  const decode = invertMatrix(sub);

  const out: Uint8Array[] = [];
  for (let j = 0; j < k; j++) {
    const original = shards[j];
    if (original) {
      out.push(Uint8Array.from(original));
      continue;
    }
    const rebuilt = new Uint8Array(size);
    for (let r = 0; r < k; r++) mulAddInto(rebuilt, shards[chosen[r]]!, decode[j][r]);
    out.push(rebuilt);
  }
  return out;
}
