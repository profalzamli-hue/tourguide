import { expect, test } from '@playwright/test';
/** Every public page, from the smallest phone to a large desktop: nothing leaves the screen, and no two fields or buttons cover each other. */
const pages = ['', 'search', 'compare?x=old-abha-morning,ridge-hike', 'board', 'search?type=guides', 'choose', 'day', 'add/photographer', 'experiences/ridge-hike', 'experiences/mountain-car', 'experiences/asir-gift-box', 'guides/salem', 'aseer', 'studio', 'shop', 'shop/panel', 'jobs', 'invest', 'trust', 'terms?for=seller', 'login'], widths = [320, 360, 397, 600, 768, 1024, 1280, 1440, 1920];
test('pages fit every width', async ({ page }) => {
  test.setTimeout(300_000); await page.emulateMedia({ reducedMotion: 'reduce' }); const bad: string[] = [];
  for (const lang of ['ar', 'en']) for (const p of pages) {
    await page.setViewportSize({ width: 1366, height: 800 }); await page.goto('./#/ar/credits'); await page.goto(`./#/${lang}/${p}`); await page.locator('h1').first().waitFor(); if (/^$|search|choose|aseer|add/.test(p)) await page.locator('.card, a[href*="guides/"]').first().waitFor();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 }); await page.waitForTimeout(60);
      bad.push(...(await page.evaluate(() => {
        const out: string[] = [], seen = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && (e as HTMLElement).checkVisibility({ visibilityProperty: true }); };
        if (document.documentElement.scrollWidth > innerWidth) out.push(`scrolls to ${document.documentElement.scrollWidth}`);
        const fields = [...document.querySelectorAll('main .input, main .btn')].filter((e) => seen(e) && !e.closest('.curtain, details:not([open]) > :not(summary)')).map((e) => ({ e, r: e.getBoundingClientRect() }));
        fields.forEach(({ e, r }, i) => { const name = (e as HTMLInputElement).name || e.textContent!.slice(0, 20); if (r.left < -1 || r.right > innerWidth + 1) out.push(`${name} is off the screen`); if (e.matches('input, select') && r.height > 60) out.push(`${name} is ${Math.round(r.height)} high`);
          for (const o of fields.slice(i + 1)) if (Math.min(r.right, o.r.right) - Math.max(r.left, o.r.left) > 2 && Math.min(r.bottom, o.r.bottom) - Math.max(r.top, o.r.top) > 2) out.push(`${name} covers ${(o.e as HTMLInputElement).name || o.e.textContent!.slice(0, 20)}`); });
        return out;
      })).map((x) => `${lang}/${p} @${width}: ${x}`));
    }
  }
  expect(bad).toEqual([]);
});
test('a date field keeps our size and says what it is when empty', async ({ page }) => {
  await page.goto('./#/ar'); const form = page.getByRole('search'), place = form.getByLabel('الوجهة'); await form.getByRole('button', { name: 'تاريخ آخر' }).click(); const date = form.getByLabel('تاريخ آخر'); await expect(date).toHaveCSS('appearance', 'none');
  expect(Math.abs((await date.boundingBox())!.height - (await place.boundingBox())!.height)).toBeLessThan(1); await expect(form.getByText('اختر التاريخ')).toBeVisible(); await date.fill('2027-02-05'); await expect(form.getByText('اختر التاريخ')).toBeHidden();
  await form.getByRole('button', { name: 'غدًا' }).click(); await expect(date).toHaveCount(0); await form.getByRole('button', { name: 'اعرض التجارب' }).click(); await expect(page).toHaveURL(/date=\d{4}-\d\d-\d\d&party=2/); await expect(page.getByRole('button', { name: 'غدًا' })).toHaveAttribute('aria-pressed', 'true');
});
test('on a phone the booking bar replaces the tabs, and the tabs return beside the form', async ({ page }) => {
  await page.goto('./#/ar/experiences/ridge-hike'); const go = page.getByRole('button', { name: 'اختر الموعد' }), tabs = page.locator('.tab-bar'), bar = page.locator('.book-bar'); await expect(go).toBeVisible(); await expect(tabs).toBeHidden(); await go.click(); await expect(page.locator('.slot').first()).toBeInViewport(); await page.locator('.slot').first().click(); await expect(bar).toContainText('500 ر.س'); await bar.getByRole('button', { name: 'إلى الحجز' }).click(); await expect(page.getByRole('button', { name: 'احجز كضيف' })).toBeInViewport(); await expect(bar).toHaveCount(0); await expect(tabs).toBeVisible();
});
