import { expect, test } from '@playwright/test';

test.describe('Resurrection Mode (virtual tear)', () => {
  test('a torn disk is resurrected and its checklist persists offline', async ({ page, context }) => {
    await page.goto('/?noboot#/studio');
    await expect(page.getByTestId('disk-sheet')).toBeVisible();
    // Wait for the service worker to take control so offline reloads are served from cache.
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 15_000 }).toBe(true);

    await page.getByRole('button', { name: 'Rip a strip' }).click();
    const torn = page.getByTestId('torn-count');
    const [count, max] = (await torn.innerText()).split(' ')[0].split('/');
    expect(Number(count)).toBe(Number(max));
    expect(Number(count)).toBeGreaterThan(0);

    await page.getByRole('button', { name: /Scan what's left/ }).click();
    await expect(page.getByText('Virtual sweep')).toBeVisible();
    // From here on, nothing may touch the network.
    await context.setOffline(true);
    await expect(page.getByRole('heading', { name: 'DISK RESURRECTED' })).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-state="resurrected"]')).toHaveCount(Number(count));

    await page.getByRole('button', { name: /Open “Night Owl Orientation”/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Night Owl Orientation' })).toBeVisible();
    await expect(page.getByText(`👻 ${count} resurrected`)).toBeVisible();

    await page.getByRole('button', { name: /Checklist/ }).click();
    const item = page.getByLabel('Collect student ID card');
    await item.check();
    await page.reload();
    await page.getByRole('button', { name: /Checklist/ }).click();
    await expect(page.getByLabel('Collect student ID card')).toBeChecked();

    await page.getByPlaceholder('Search this disk…').fill('ghost tour');
    await expect(page.getByText('1 result')).toBeVisible();
  });

  test('too much damage is refused, never guessed', async ({ page }) => {
    await page.goto('/?noboot#/studio');
    const max = Number((await page.getByTestId('torn-count').innerText()).split('/')[1].split(' ')[0]);
    const sectors = page.getByRole('button', { name: /^Tear off sector/ });
    for (let i = 0; i <= max; i++) await sectors.first().click();
    await expect(page.getByTestId('torn-count')).toHaveText(`${max + 1}/${max} torn`);

    await page.getByRole('button', { name: /Scan what's left/ }).click();
    await expect(page.getByText(/Keep sweeping: 1 more sector/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('resurrect')).toBeDisabled();
  });
});
