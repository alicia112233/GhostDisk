import { hex32 } from '../core/crc32';
import type { GhostPack } from '../core/pack';
import { qrMatrix } from './qr';
import { gridColumns, planSheets, sectorLabel } from './sheetLayout';

/**
 * Render one disk sheet to an A4 PNG (200 dpi) for sharing or printing elsewhere.
 * `indices` selects the sectors on this sheet (default: all); `sheet` labels multi-sheet disks.
 */
export async function renderSheetPng(
  pack: GhostPack,
  frames: string[],
  diskId: number,
  k: number,
  m: number,
  indices: readonly number[] = frames.map((_, i) => i),
  sheet: { n: number; of: number } = { n: 1, of: 1 },
): Promise<Blob> {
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
  if (sheet.of > 1) ctx.fillText(`sheet ${sheet.n} of ${sheet.of}`, W - pad, pad + 144);
  ctx.textAlign = 'left';

  const top = pad + 220;
  const bottom = H - pad - 80;
  const cols = gridColumns(indices.length);
  const rows = Math.ceil(indices.length / cols);
  const gap = 36;
  const cell = Math.min((W - 2 * pad - gap * (cols - 1)) / cols, (bottom - top - gap * (rows - 1)) / rows - 34);

  indices.forEach((i, pos) => {
    const f = frames[i];
    const r = Math.floor(pos / cols);
    const c = pos % cols;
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
    const page = sheet.of > 1 ? `S${sheet.n} ` : '';
    ctx.fillText(`${page}${String(i + 1).padStart(2, '0')}/${frames.length}  ${sectorLabel(i, k)}`, x + mod * quiet, y + cell + 26);
  });

  ctx.font = '28px sans-serif';
  ctx.fillStyle = '#333';
  ctx.fillText(
    sheet.of > 1
      ? `Scan any ${k} of all ${frames.length} codes, from any of the ${sheet.of} sheets. No internet needed.`
      : `Scan any ${k} of these ${frames.length} codes with the GhostDisk reader. No internet needed.`,
    pad,
    H - pad,
  );

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png'));
}

/** Download one PNG per sheet. Single-sheet disks keep the plain `<base>.png` name. */
export async function downloadSheetPngs(pack: GhostPack, frames: string[], diskId: number, k: number, m: number, base: string): Promise<void> {
  const sheets = planSheets(frames.length);
  for (let s = 0; s < sheets.length; s++) {
    const blob = await renderSheetPng(pack, frames, diskId, k, m, sheets[s], { n: s + 1, of: sheets.length });
    downloadBlob(blob, sheets.length > 1 ? `${base}-sheet${s + 1}of${sheets.length}.png` : `${base}.png`);
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
