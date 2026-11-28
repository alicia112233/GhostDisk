// Rasterises the 16x16 pixel-art floppy into PWA icons with no native deps.
// pngjs ships with the qrcode package. Run: npm run icons
import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const BG = [7, 9, 12];
const BODY = [27, 36, 48];
const SHUTTER = [169, 180, 192];
const SHADOW = [125, 136, 148];
const HOLE = [42, 51, 61];
const LABEL = [57, 255, 136];
const LINE = [24, 110, 60];

// Same geometry as src/components/PixelFloppy.tsx
function pixel(x, y) {
  if (x === 15 && y === 0) return BG;
  if ((x === 1 || x === 14) && y === 14) return BG;
  if (y < 6 && x >= 4 && x < 12) {
    if (y === 5) return SHADOW;
    if (x >= 9 && x < 11 && y >= 1 && y < 5) return HOLE;
    return SHUTTER;
  }
  if (y >= 8 && y < 15 && x >= 2 && x < 14) {
    if ((y === 10 && x >= 3 && x < 13) || (y === 12 && x >= 3 && x < 10)) return LINE;
    return LABEL;
  }
  return BODY;
}

function render(size, padFraction) {
  const png = new PNG({ width: size, height: size });
  const pad = Math.round(size * padFraction);
  const cell = (size - 2 * pad) / 16;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = Math.floor((x - pad) / cell);
      const gy = Math.floor((y - pad) / cell);
      const inside = gx >= 0 && gx < 16 && gy >= 0 && gy < 16;
      const [r, g, b] = inside ? pixel(gx, gy) : BG;
      const i = (y * size + x) * 4;
      png.data[i] = r;
      png.data[i + 1] = g;
      png.data[i + 2] = b;
      png.data[i + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', render(192, 0.1));
writeFileSync('public/icons/icon-512.png', render(512, 0.1));
writeFileSync('public/icons/icon-512-maskable.png', render(512, 0.2));
console.log('icons written to public/icons');
