import { hex32 } from '../core/crc32';
import type { GhostPack } from '../core/pack';
import { gridColumns } from '../components/DiskSheet';
import { qrMatrix } from './qr';

/** Render the disk sheet to an A4 PNG (200 dpi) for sharing or printing elsewhere. */
export async function renderSheetPng(pack: GhostPack, frames: string[], diskId: number, k: number, m: number): Promise<Blob> {
  const W = 1654;
  const H = 2339;
  const pad = 90;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = pack.accent ?? '#39ff88';
  ctx.fillRect(pad, pad, 24, 150);
  ctx.fillStyle = '#111';
  ctx.font = 'bold 30px monospace';
  ctx.fillText('GHOSTDISK · OFFLINE APP', pad + 50, pad + 36);
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText(pack.title.slice(0, 32), pad + 50, pad + 112);
  ctx.font = '32px sans-serif';
  if (pack.subtitle) ctx.fillText(pack.subtitle.slice(0, 60), pad + 50, pad + 156);
  ctx.font = '26px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`ID ${hex32(diskId)}`, W - pad, pad + 36);
  ctx.fillText(`${k} data + ${m} parity`, W - pad, pad + 72);
  ctx.fillText(`lose up to ${m}`, W - pad, pad + 108);
  ctx.textAlign = 'left';

  const top = pad + 220;
  const bottom = H - pad - 80;
  const cols = gridColumns(frames.length);
  const rows = Math.ceil(frames.length / cols);
  const gap = 36;
  const cell = Math.min((W - 2 * pad - gap * (cols - 1)) / cols, (bottom - top - gap * (rows - 1)) / rows - 34);

  frames.forEach((f, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = pad + c * (cell + gap);
    const y = top + r * (cell + 34 + gap);
    const q = qrMatrix(f);
    const quiet = 2;
    const mod = cell / (q.size + 2 * quiet);
    ctx.fillStyle = '#000';
    for (let rr = 0; rr < q.size; rr++) {
      for (let cc = 0; cc < q.size; cc++) {
        if (q.dark(rr, cc)) {
          ctx.fillRect(Math.floor(x + (cc + quiet) * mod), Math.floor(y + (rr + quiet) * mod), Math.ceil(mod), Math.ceil(mod));
        }
      }
    }
    ctx.font = '24px monospace';
    ctx.fillStyle = '#555';
    const parity = i >= k;
    ctx.fillText(`${String(i + 1).padStart(2, '0')}/${frames.length}  ${parity ? 'P' : 'D'}${(parity ? i - k : i) + 1}`, x + mod * quiet, y + cell + 26);
  });

  ctx.font = '28px sans-serif';
  ctx.fillStyle = '#333';
  ctx.fillText(`Scan any ${k} of these ${frames.length} codes with the GhostDisk reader. No internet needed.`, pad, H - pad);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png'));
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
