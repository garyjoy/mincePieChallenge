import { test, expect } from '@playwright/test';

async function unlockHost(page) {
  await page.getByLabel('Host PIN', { exact: true }).fill('555');
  await page.getByRole('button', { name: 'Unlock Host setup', exact: true }).click();
}

test('a full tasting preserves blind results and reveals only when finished', async ({ page }) => {
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('link', { name: 'Host setup' }).first().click();
  await unlockHost(page);
  for (const source of ['Tesco Finest', 'Waitrose', 'Homemade']) {
    await page.getByLabel('Source / description').fill(source);
    await page.getByLabel('Quantity', { exact: true }).fill('4');
    await page.getByRole('button', { name: 'Add pie +' }).click();
  }
  await page.getByRole('link', { name: 'Order pies', exact: true }).click();
  await expect(page.getByText('Tesco Finest')).toHaveCount(0);
  await page.getByLabel('Your name', { exact: true }).fill('Alex');
  await page.getByRole('button', { name: 'More pies' }).click({ clickCount: 2 });
  await page.getByRole('checkbox', { name: 'Cream', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Custard', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Ice cream', exact: true }).check();
  await page.screenshot({ path: test.info().outputPath('order-page.png'), fullPage: true });
  await page.getByRole('button', { name: 'Pick my mystery pies' }).click();
  await expect(page.getByRole('dialog')).toContainText('Alex');
  await expect(page.locator('.order-reveal .pie-badge')).toHaveCount(3);
  await page.getByRole('button', { name: 'Lovely, thank you' }).click();
  await page.getByRole('link', { name: /^Kitchen/ }).click();
  await expect(page.locator('.ticket')).toContainText('Cream + Custard + Ice cream');
  await page.getByRole('button', { name: 'Ready & served' }).click();
  await page.getByRole('link', { name: 'Score pies', exact: true }).click();
  await page.getByRole('button', { name: /Alex/ }).click();
  await expect(page.getByText('One of the worst mince pies', { exact: false })).toBeVisible();
  await expect(page.getByText('Tell me where these came from', { exact: false })).toBeVisible();
  await expect(page.locator('.score-card').first().locator('.score-option')).toHaveCount(5);
  for (let n = 0; n < 2; n++) {
    const card = page.locator('.score-card').nth(n);
    await card.getByRole('button', { name: String(3 + n), exact: true }).click();
    await card.getByRole('button', { name: /Save score/ }).click();
  }
  await page.getByRole('link', { name: 'Results', exact: true }).click();
  await expect(page.getByText('The first results will appear', { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.locator('.result-row')).toHaveCount(0);
  await page.getByRole('link', { name: 'Score pies', exact: true }).click();
  await page.getByRole('button', { name: /Alex/ }).click();
  await page.locator('.score-card').nth(2).getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: /Save score/ }).click();
  await page.getByRole('link', { name: 'Results', exact: true }).click();
  await expect(page.locator('.result-row')).toHaveCount(3);
  await expect(page.locator('.result-row').first()).toContainText('5.00');
  await expect(page.getByText('Tesco Finest')).toHaveCount(0);
  await page.getByRole('link', { name: 'Host setup' }).click();
  await unlockHost(page);
  await page.getByRole('button', { name: 'Finish & reveal sources' }).click();
  await page.getByRole('button', { name: 'Finish & reveal', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Tesco Finest/ })).toBeVisible();
  await expect(page.getByText('Final results', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Final results', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('pending cancellation restores stock and fresh start clears data', async ({ page }) => {
  await page.goto('/#setup');
  await unlockHost(page);
  await page.getByLabel('Source / description').fill('Test bakery');
  await page.getByLabel('Quantity', { exact: true }).fill('1');
  await page.getByRole('button', { name: 'Add pie +' }).click();
  await page.getByRole('link', { name: 'Order pies', exact: true }).click();
  await page.getByLabel('Your name', { exact: true }).fill('Sam');
  await page.getByRole('button', { name: 'Pick my mystery pies' }).click();
  await page.getByRole('button', { name: 'Lovely, thank you' }).click();
  await expect(page.getByText('All pies spoken for')).toBeVisible();
  await page.getByRole('link', { name: /^Kitchen/ }).click();
  await page.getByRole('button', { name: 'Cancel order & return stock' }).click();
  await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
  await page.getByRole('link', { name: 'Order pies', exact: true }).click();
  await expect(page.getByLabel('Your name', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Host setup' }).click();
  await unlockHost(page);
  await page.getByRole('button', { name: 'Start a new challenge' }).click();
  await page.getByLabel('Type NEW to confirm').fill('NEW');
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await expect(page.getByText('No pies yet.', { exact: false })).toBeVisible();
});

test('backup download restores stock and orders after a reset', async ({ page }) => {
  await page.goto('/#setup');
  await unlockHost(page);
  await page.getByLabel('Source / description').fill('Family recipe');
  await page.getByRole('button', { name: 'Add pie +' }).click();
  await page.getByRole('link', { name: 'Order pies', exact: true }).click();
  await page.getByLabel('Your name', { exact: true }).fill('Pat');
  await page.getByRole('button', { name: 'Pick my mystery pies' }).click();
  await page.getByRole('button', { name: 'Lovely, thank you' }).click();
  await page.getByRole('link', { name: 'Host setup' }).click();
  await unlockHost(page);
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup', exact: true }).click();
  const download = await downloadEvent;
  const backup = await download.path();
  await page.getByRole('button', { name: 'Start a new challenge' }).click();
  await page.getByLabel('Type NEW to confirm').fill('NEW');
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await page.locator('#import-file').setInputFiles(backup);
  await expect(page.getByRole('dialog')).toContainText('1 varieties and 1 orders');
  await page.getByRole('dialog').getByRole('button', { name: 'Restore backup', exact: true }).click();
  await expect(page.getByText('Family recipe', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: /^Kitchen/ }).click();
  await expect(page.locator('.ticket')).toContainText('Pat');
});

test('storage failures roll back an order and never show a success confirmation', async ({ page }) => {
  await page.goto('/#setup');
  await unlockHost(page);
  await page.getByLabel('Source / description').fill('Bakery');
  await page.getByRole('button', { name: 'Add pie +' }).click();
  await page.getByRole('link', { name: 'Order pies', exact: true }).click();
  await page.getByLabel('Your name', { exact: true }).fill('Alex');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('Storage full'); }; });
  await page.getByRole('button', { name: 'Pick my mystery pies' }).click();
  await expect(page.getByRole('alert')).toContainText('No changes were saved');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link', { name: /^Kitchen/ }).click();
  await expect(page.locator('.ticket')).toHaveCount(0);
});


test('Host setup requires the PIN on every visit and never renders sources while locked', async ({ page }) => {
  await page.goto('/#setup');
  await page.getByLabel('Host PIN', { exact: true }).fill('123');
  await page.getByRole('button', { name: 'Unlock Host setup', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('That PIN isn’t right');
  await expect(page.getByLabel('Source / description')).toHaveCount(0);
  await unlockHost(page);
  await page.getByLabel('Source / description').fill('Secret bakery');
  await page.getByRole('button', { name: 'Add pie +' }).click();
  await expect(page.getByText('Secret bakery', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Order pies', exact: true }).click();
  await page.goBack();
  await expect(page.getByLabel('Host PIN', { exact: true })).toBeVisible();
  await expect(page.getByText('Secret bakery', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download backup', exact: true })).toHaveCount(0);
  await unlockHost(page);
  await page.reload();
  await expect(page.getByLabel('Host PIN', { exact: true })).toBeVisible();
  await expect(page.getByText('Secret bakery', { exact: true })).toHaveCount(0);
  await unlockHost(page);
  await page.getByRole('link', { name: 'Results', exact: true }).click();
  await page.getByRole('link', { name: 'Host setup' }).click();
  await expect(page.getByLabel('Host PIN', { exact: true })).toBeVisible();
  await expect(page.getByText('Secret bakery', { exact: true })).toHaveCount(0);
});
