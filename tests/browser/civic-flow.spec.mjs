import { test, expect } from './fixtures.mjs';

test('rti-letter pre-fills cross-page civic params with civic banner label', async ({ page }) => {
  await page.goto('rti-letter.html?city=Manali&ward=4&pc=Mandi&topic=roads&days_overdue=12');
  await expect(page.locator('#rl-handoff-banner')).toBeVisible();
  await expect(page.locator('#rl-handoff-label')).toHaveText('Pre-filled Civic Context:');
  await expect(page.locator('input[name="ls"]')).toHaveValue('Mandi');
  await expect(page.locator('input[name="place"]')).toHaveValue(/Manali/);
  await expect(page.locator('input[name="place"]')).toHaveValue(/Ward 4/);
  await expect(page.locator('#rl-letter')).toContainText('Category: roads');
  await expect(page.locator('#rl-letter')).toContainText('12 days overdue');
  await expect(page.locator('#rl-ics')).toBeVisible();
  await expect(page.locator('#rl-cpgrams')).toBeVisible();

  await page.locator('#rl-mode-appeal').click();
  await expect(page.locator('#rl-appeal-fields')).toBeVisible();
  await expect(page.locator('#rl-letter')).toContainText('FIRST APPEAL UNDER SECTION 19(1)');
});

test('city hub loads Manali with Demands link, agency routing, and readable contrast', async ({ page }) => {
  await page.goto('city.html?id=800100');
  await expect(page.locator('#ch-detail')).toBeVisible();
  await expect(page.locator('#ch-demands')).toBeVisible();
  await expect(page.locator('#ch-demands')).toHaveAttribute('href', /demands\.html\?city=/);
  await expect(page.locator('#ch-routing')).toBeVisible();
  const contrast = await page.evaluate(() => {
    const title = document.getElementById('ch-title');
    if (!title) return { ok: false, reason: 'missing title' };
    const fg = getComputedStyle(title).color;
    const bg = getComputedStyle(document.body).backgroundColor;
    return { ok: fg !== bg, fg, bg };
  });
  expect(contrast.ok, `Foreground (${contrast.fg}) matches background (${contrast.bg})`).toBe(true);
});

test('demands page opens cleanly with ?city= filter in default light theme', async ({ page }) => {
  await page.goto('demands.html?city=Manali');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('body')).not.toBeEmpty();
  await expect(page.locator('main .memo-head')).toBeHidden();
  await expect(page.locator('main #demandsList')).toBeHidden();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(overflow).toBe(true);
});
