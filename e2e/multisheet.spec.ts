import { expect, type Page, test } from '@playwright/test';

/** A pack too big for one sheet: pseudo-random text barely compresses. Deterministic so runs are repeatable. */
function bigPack() {
  let seed = 0x2545f491;
  const rand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 2 ** 32;
  };
  const words = (n: number) =>
    Array.from({ length: n }, () => Array.from({ length: 3 + Math.floor(rand() * 6) }, () => String.fromCharCode(97 + Math.floor(rand() * 26))).join('')).join(' ');
  return {
    v: 1,
    title: 'Field Notes Archive',
    pages: [
      { id: 'one', title: 'One', blocks: [{ type: 'text', text: words(600) }, { type: 'text', text: words(600) }] },
      { id: 'two', title: 'Two', blocks: [{ type: 'checklist', id: 'pack', items: [{ id: 'torch', label: 'Torch' }] }] },
    ],
  };
}

async function openBigDraft(page: Page) {
  const pack = bigPack();
  await page.addInitScript((json) => localStorage.setItem('ghostdisk.studio.draft', json), JSON.stringify(pack));
  await page.goto('/?noboot#/studio');
}

test.describe('Multi-sheet disks', () => {
  test('a disk too big for one sheet spans several and survives losing a whole sheet', async ({ page }) => {
    await openBigDraft(page);
    const sheets = page.getByTestId('disk-sheet');
    await expect(sheets).toHaveCount(2);
    await expect(page.getByRole('region', { name: 'Sheet 1 of 2' })).toBeVisible();
    for (const sheet of await sheets.all()) {
      expect(await sheet.locator('li').count()).toBeLessThanOrEqual(30);
    }

    // Standard redundancy cannot rebuild a whole lost sheet, and the Studio says so.
    await expect(page.getByTestId('sheet-summary')).toContainText('Choose Heavy redundancy');
    await page.getByRole('radio', { name: 'Heavy' }).click();
    await expect(page.getByTestId('sheet-summary')).toContainText('Losing any one whole sheet is survivable');

    await page.getByRole('button', { name: 'Lose sheet 2' }).click();
    const [count, max] = (await page.getByTestId('torn-count').innerText()).split(' ')[0].split('/').map(Number);
    expect(count).toBe(await sheets.nth(1).locator('li').count());
    expect(count).toBeLessThanOrEqual(max);

    await page.getByRole('button', { name: /Scan what's left/ }).click();
    await expect(page.getByRole('heading', { name: 'DISK RESURRECTED' })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-state="resurrected"]')).toHaveCount(count);
  });

  test('a multi-sheet disk prints one sheet per A4 page', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'PDF output needs Chromium');
    await openBigDraft(page);
    await page.getByRole('button', { name: 'Save to library' }).click();
    await expect(page.getByRole('button', { name: 'Saved ✓' })).toBeVisible();
    const id = /ID ([0-9A-F]{8})/i.exec(await page.getByTestId('disk-sheet').first().innerText())![1];

    await page.goto(`/?noboot#/print/${id}`);
    await expect(page.getByTestId('disk-sheet')).toHaveCount(2);
    await expect(page.getByText('Prints on 2 A4 sheets.')).toBeVisible();
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
    const pages = pdf.match(/\/Type\s*\/Page(?!s)/g) ?? [];
    expect(pages).toHaveLength(2);
  });
});
