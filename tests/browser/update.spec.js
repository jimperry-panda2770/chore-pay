'use strict';
// A published update: it waits for a yes, keeps people's information, and a bad one does no harm.
const fs = require('node:fs'), path = require('node:path'), { test, expect, saved, raw, everything, kit, go } = require('./site.js'), { TOKEN } = require('../samples.js');
const NEXT = '99.1.0', look = page => page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()).catch(() => {})), version = page => page.evaluate(() => APP.version), names = page => page.evaluate(() => caches.keys()), bar = page => page.locator('#update');

test('an update waits, says what it brings, and installs after a yes. Everything saved is still there', async ({ page, site }) => {
  await site.open(page); await site.ready(page); const before = await everything(page); site.publish(NEXT, 'A calmer Review.'); site.edit('app.js', "title('Review work')", "title('Look at work')"); await look(page); await expect(bar(page)).toContainText(`Update ready: ${site.app.version} to ${NEXT}`); await expect(bar(page)).toContainText('A calmer Review.');
  await page.reload(); expect(await version(page), 'reloading does not install it').toBe(site.app.version); await bar(page).getByRole('button', { name: 'Update now' }).click(); await expect(bar(page)).toContainText(`Updated to version ${NEXT}`); expect(await version(page)).toBe(NEXT); expect(await everything(page)).toEqual({ ...before, 'chore-pay.version': JSON.stringify(NEXT), 'chore-pay.used': expect.any(String) }); expect((await names(page)).sort()).toEqual([`chore-pay-v${NEXT}`]);
  await bar(page).getByRole('button', { name: 'OK' }).click(); await page.reload(); await expect(page.locator('main h1')).toHaveText('Look at work'); await expect(bar(page)).toBeEmpty();
});

test('Later leaves everything alone', async ({ page, site }) => { await site.open(page); await site.ready(page); site.publish(NEXT); await look(page); await bar(page).getByRole('button', { name: 'Later' }).click(); await expect(bar(page)).toBeEmpty(); expect(await version(page)).toBe(site.app.version); await page.evaluate(() => Kit.ACTIONS.news()); await expect(kit(page)).toContainText('Ready to install'); });

test('after the app is fully closed the update may finish, and it says so', async ({ page, context, site }) => {
  await site.open(page); await site.ready(page); site.publish(NEXT); await look(page); await expect(bar(page)).toContainText('Update ready'); await page.close(); const again = await context.newPage(); await again.clock.install({ time: new Date('2027-01-06T12:00:00') });
  await expect(async () => { await again.goto('about:blank'); await again.goto(site.url); expect(await version(again)).toBe(NEXT); }).toPass(); expect(await raw(again, site.key)).toBe(TOKEN); expect(await saved(again, 'chore-pay.version')).toBe(NEXT);
});

test('an update that fails to download is dropped, the old version keeps working, and it tries again', async ({ page, context, site, errors }) => {
  await site.open(page); await site.ready(page); site.publish(NEXT); site.broken.add('app.js'); await look(page); await page.waitForTimeout(800); await expect(bar(page)).toBeEmpty(); await context.setOffline(true); await page.reload(); await expect(page.locator('main h1')).toHaveText('Review work'); expect(await version(page)).toBe(site.app.version); await context.setOffline(false);
  site.broken.clear(); await look(page); await expect(bar(page)).toContainText('Update ready'); errors.length = 0; // the browser reports the failed download as an error
});

test('new files are never mixed with old ones, even when the browser has its own copies', async ({ browser, site }) => {
  // Blocking the internet turns off the browser's own file copies, so this test opens a separate window that keeps them.
  const context = await browser.newContext(), page = await context.newPage(); await site.open(page); await site.ready(page); site.publish(NEXT); fs.appendFileSync(path.join(site.root, 'kit.css'), '\nh1 { letter-spacing: 7px !important; }\n'); expect(await page.evaluate(async () => (await (await fetch('kit.css?x', { cache: 'force-cache' })).text()).includes('7px !important')), 'this version still has the old file').toBe(false);
  await look(page); await bar(page).getByRole('button', { name: 'Update now' }).click(); await expect(bar(page)).toContainText('Updated to version'); await expect(page.locator('main h1')).toHaveCSS('letter-spacing', '7px'); await context.close();
});

test('our other apps’ offline copies are never removed', async ({ page, site }) => {
  const others = ['needs-list-1.3.0', 'food-roulette-2.9.1', 'stardust-2048-1.9.0', 'chore-jar-1.5.0', 'print-list-v3', 'something-else']; await site.open(page); await site.ready(page); await page.evaluate(async list => { for (const n of [...list, 'chore-pay-v0.0.1']) await (await caches.open(n)).put('x', new Response('kept')); }, others); site.publish(NEXT); await look(page); await bar(page).getByRole('button', { name: 'Update now' }).click(); await expect(bar(page)).toContainText('Updated to version'); expect((await names(page)).sort()).toEqual([...others, `chore-pay-v${NEXT}`].sort());
});

test('an update never closes what someone has open', async ({ page, site }) => {
  await site.open(page); await site.ready(page); await page.locator('header.top [data-do=help]').click(); site.publish(NEXT, 'A new color.'); await look(page); await page.waitForTimeout(800); expect(await version(page)).toBe(site.app.version); await expect(kit(page)).toBeVisible(); await page.keyboard.press('Escape'); await expect(bar(page)).toContainText('A new color.');
});
test('an update never wipes work that is being typed', async ({ page, site }) => { await site.open(page, 'P1'); await site.ready(page); await go(page, 'Add work'); await page.locator('#f-n').fill('Half a note'); site.publish(NEXT); await look(page); await expect(bar(page)).toContainText('Update ready'); await expect(page.locator('#f-n')).toHaveValue('Half a note'); expect(await version(page)).toBe(site.app.version); });
