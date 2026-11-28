/**
 * Base45 (RFC 9285). Its 45-character alphabet is exactly the QR
 * "alphanumeric" character set, so QR encoders can pack the text at
 * 5.5 bits per character instead of 8 bits in byte mode.
 */
export const BASE45_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

const LOOKUP = (() => {
  const t = new Int16Array(128).fill(-1);
  for (let i = 0; i < BASE45_ALPHABET.length; i++) t[BASE45_ALPHABET.charCodeAt(i)] = i;
  return t;
})();

export class Base45Error extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'Base45Error';
  }
}

export function encodeBase45(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    let n = bytes[i] * 256 + bytes[i + 1];
    const c = n % 45;
    n = (n - c) / 45;
    const d = n % 45;
    const e = (n - d) / 45;
    out += BASE45_ALPHABET[c] + BASE45_ALPHABET[d] + BASE45_ALPHABET[e];
  }
  if (bytes.length % 2 === 1) {
    const n = bytes[bytes.length - 1];
    out += BASE45_ALPHABET[n % 45] + BASE45_ALPHABET[Math.floor(n / 45)];
  }
  return out;
}

function val(text: string, i: number): number {
  const code = text.charCodeAt(i);
  const v = code < 128 ? LOOKUP[code] : -1;
  if (v < 0) throw new Base45Error(`invalid base45 character at ${i}`);
  return v;
}

export function decodeBase45(text: string): Uint8Array {
  const rem = text.length % 3;
  if (rem === 1) throw new Base45Error('invalid base45 length');
  const out = new Uint8Array(Math.floor(text.length / 3) * 2 + (rem === 2 ? 1 : 0));
  let o = 0;
  let i = 0;
  for (; i + 2 < text.length; i += 3) {
    const n = val(text, i) + val(text, i + 1) * 45 + val(text, i + 2) * 2025;
    if (n > 0xffff) throw new Base45Error(`base45 triplet out of range at ${i}`);
    out[o++] = n >> 8;
    out[o++] = n & 0xff;
  }
  if (rem === 2) {
    const n = val(text, i) + val(text, i + 1) * 45;
    if (n > 0xff) throw new Base45Error(`base45 pair out of range at ${i}`);
    out[o++] = n;
  }
  return out;
}
