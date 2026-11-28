import { expect, test } from '@playwright/test';
import QRCode from 'qrcode';
import { encodePack } from '../src/core/codec';
import { MUSEUM_PACK } from '../src/core/templates';

/**
 * Real optical path: QR images are rendered in Node, uploaded as photos, and
 * decoded in the browser by ZXing. A third of the sectors are "lost".
 */
test('photos of a damaged disk are decoded and resurrected', async ({ page }) => {
  const disk = encodePack(MUSEUM_PACK);
  const survivors = disk.frames.map((f, i) => ({ f, i })).filter(({ i }) => i % 3 !== 1).slice(0, disk.k);
  expect(disk.frames.length - survivors.length).toBeGreaterThan(0);

  const files = await Promise.all(
    survivors.map(async ({ f, i }) => ({
      name: `sector-${i}.png`,
      mimeType: 'image/png',
      buffer: await QRCode.toBuffer(f, { errorCorrectionLevel: 'M', scale: 5, margin: 3 }),
    })),
  );

  await page.goto('/?noboot#/scan');
  await page.getByTestId('image-input').setInputFiles(files);

  await expect(page.getByTestId('resurrect')).toBeEnabled({ timeout: 45_000 });
  await page.getByTestId('resurrect').click();
  await expect(page.getByRole('heading', { name: 'DISK RESURRECTED' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Open “Hall of Forgotten Machines”/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Hall of Forgotten Machines' })).toBeVisible();
});

test('a photo of a different QR code is ignored', async ({ page }) => {
  await page.goto('/?noboot#/scan');
  await page.getByTestId('image-input').setInputFiles({
    name: 'link.png',
    mimeType: 'image/png',
    buffer: await QRCode.toBuffer('https://example.com', { scale: 6 }),
  });
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('resurrect')).toBeDisabled();
});
