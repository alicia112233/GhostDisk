import { expect, test } from '@playwright/test';

/**
 * Device to device: one browser shows a library disk's sectors on screen, and a
 * second, separate browser context (another phone) decodes screenshots of that
 * screen with ZXing. A third of the sectors are never captured.
 */
test('a disk beamed from one screen is resurrected on another device', async ({ page, browser }) => {
  // Photos with sectors missing get the full ZXing crop sweep each, which takes a while.
  test.setTimeout(240_000);
  await page.goto('/?noboot#/studio');
  await page.getByRole('button', { name: 'Save to library' }).click();
  await expect(page.getByRole('button', { name: 'Saved ✓' })).toBeVisible();
  const id = /ID ([0-9A-F]{8})/i.exec(await page.getByTestId('disk-sheet').first().innerText())![1];

  await page.goto(`/?noboot#/disk/${id}`);
  await page.getByRole('link', { name: 'Beam this disk to another phone' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Night Owl Orientation' })).toBeVisible();

  // Auto-cycling: the sector on screen changes by itself.
  const position = page.getByTestId('beam-position');
  const first = await position.innerText();
  await expect(position).not.toHaveText(first, { timeout: 3_000 });

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Paused.')).toBeVisible();
  const total = Number((await position.innerText()).split('/')[1]);
  const shots: { name: string; mimeType: string; buffer: Buffer }[] = [];
  for (let i = 0; i < total; i++) {
    const n = Number((await position.innerText()).split(' · ')[1].split('/')[0]) - 1;
    if (n % 3 !== 1) {
      shots.push({ name: `beam-${n}.png`, mimeType: 'image/png', buffer: await page.getByTestId('beam-frame').screenshot({ scale: 'css' }) });
    }
    await page.getByRole('button', { name: 'Next sector' }).click();
  }

  const other = await browser.newContext();
  const receiver = await other.newPage();
  await receiver.goto('/?noboot#/scan');
  await receiver.getByTestId('image-input').setInputFiles(shots);
  await expect(receiver.getByText(/Enough sectors\./), `captured ${shots.length} of ${total}`).toBeVisible({ timeout: 180_000 });
  await receiver.getByTestId('resurrect').click();
  await expect(receiver.getByRole('heading', { name: 'DISK RESURRECTED' })).toBeVisible({ timeout: 20_000 });
  await receiver.getByRole('button', { name: /Open “Night Owl Orientation”/ }).click();
  await expect(receiver.getByRole('heading', { level: 1, name: 'Night Owl Orientation' })).toBeVisible();
  await other.close();
});

test('beaming a disk that is not in the library explains why nothing shows', async ({ page }) => {
  await page.goto('/?noboot#/beam/DEADBEEF');
  await expect(page.getByText('This disk is not in your library, so there is nothing to beam.')).toBeVisible();
});
