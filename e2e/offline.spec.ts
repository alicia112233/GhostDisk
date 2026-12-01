import { expect, test } from '@playwright/test';

test('the reader works with no network after the first visit', async ({ page, context }) => {
  await page.goto('/?noboot');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Reload once so the page is controlled by the service worker.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: /The internet you can print/ })).toBeVisible();
  await page.getByRole('link', { name: 'Scan', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Read a disk' })).toBeVisible();
  await page.getByRole('link', { name: 'Studio', exact: true }).click();
  await expect(page.getByTestId('disk-sheet')).toBeVisible();

  // Burn, beam and reprint a disk with the network still off.
  await page.getByRole('button', { name: 'Save to library' }).click();
  await expect(page.getByRole('button', { name: 'Saved ✓' })).toBeVisible();
  const id = /ID ([0-9A-F]{8})/i.exec(await page.getByTestId('disk-sheet').first().innerText())![1];
  await page.goto(`/?noboot#/beam/${id}`);
  await expect(page.getByTestId('beam-frame')).toBeVisible();
  await page.goto(`/?noboot#/print/${id}`);
  await expect(page.getByTestId('disk-sheet')).toBeVisible();
});

test('screens render at every size', async ({ page }, info) => {
  for (const [name, path] of [
    ['library', '/?noboot#/'],
    ['studio', '/?noboot#/studio'],
    ['scanner', '/?noboot#/scan'],
    ['beam', '/?noboot#/beam/DEADBEEF'],
  ] as const) {
    await page.goto(path);
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${name} has horizontal overflow`).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `e2e/screenshots/${info.project.name}-${name}.png`, fullPage: true });
  }
});
