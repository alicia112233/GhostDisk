import QRCode from 'qrcode';

export interface QrMatrix {
  size: number;
  /** SVG path data, one 1x1 square per dark module. */
  path: string;
  dark: (r: number, c: number) => boolean;
}

const cache = new Map<string, QrMatrix>();

/** Build a QR matrix. ECC level M (15%) on top of GhostDisk's own erasure coding. */
export function qrMatrix(text: string): QrMatrix {
  const hit = cache.get(text);
  if (hit) return hit;
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const { size, data } = qr.modules;
  const dark = (r: number, c: number) => data[r * size + c] === 1;
  let path = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!dark(r, c)) continue;
      let run = 1;
      while (c + run < size && dark(r, c + run)) run++;
      path += `M${c} ${r}h${run}v1h-${run}z`;
      c += run - 1;
    }
  }
  const m = { size, path, dark };
  cache.set(text, m);
  return m;
}
