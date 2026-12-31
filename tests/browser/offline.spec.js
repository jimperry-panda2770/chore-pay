'use strict';
// Offline use, the service worker and installing. Pay is never kept on the phone, so without a signal the app opens and says so.
const fs = require('node:fs'), { test, expect, FOLDER, raw, everything, kit, title, go, more, tap } = require('./site.js'), { TOKEN } = require('../samples.js'), { offlineFiles } = require('../../scripts/project.js');

test('every file is kept on the device, in this app’s own folder', async ({ page, site }) => {
  await site.open(page); await site.ready(page); const state = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready, kept = {}; for (const n of await caches.keys()) kept[n] = (await (await caches.open(n)).keys()).map(q => new URL(q.url).pathname).sort(); return { scope: new URL(r.scope).pathname, kept }; });
  const at = f => `/${FOLDER}/${f === './' ? '' : f}`; expect(state.scope).toBe(at('./')); expect(state.kept).toEqual({ [`chore-pay-v${site.app.version}`]: offlineFiles(fs.readFileSync(`${site.root}/sw.js`, 'utf8')).map(at).sort() });
});
test('names and pay are never kept on the phone', async ({ page, site }) => {
  const seen = async who => { const all = JSON.stringify(await everything(page)) + await page.evaluate(async () => { let t = ''; for (const n of await caches.keys()) { const c = await caches.open(n); for (const q of await c.keys()) if (/json|script|html/.test((await c.match(q)).headers.get('content-type') || '')) t += await (await c.match(q)).text(); } return t; }); expect(all, who).not.toMatch(/Fern|Robin|All clean|A kite/); };
  await site.open(page); await site.ready(page); for (const t of ['Calendar', 'Pay', 'Reports', 'Review']) await go(page, t); await tap(page, 'Approve'); await seen('the parent');
});
test('without a signal the app still opens, keeps the sign-in, says what is wrong, and comes back', async ({ page, context, site, errors }) => {
  const script = await site.open(page); await site.ready(page); script.refuse(() => 'offline'); await context.setOffline(true); await page.reload(); await expect(page.locator('h1')).toHaveText('Can\'t open right now'); await expect(page.locator('.error')).toContainText('Check your connection'); expect(await raw(page, site.key)).toBe(TOKEN);
  await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.locator('h1')).toHaveText('Can\'t open right now'); script.refuse(null); await context.setOffline(false); await page.getByRole('button', { name: 'Try again' }).click(); await expect(title(page)).toHaveText('Review work'); errors.length = 0;
});
test('when the signal is lost, what is on the screen stays and nothing is lost', async ({ page, site, errors }) => {
  const script = await site.open(page, 'P1'); await go(page, 'Add work'); await page.getByRole('radio', { name: 'Dishes' }).check({ force: true }); await page.locator('#f-n').fill('Both sinks'); script.refuse(() => 'offline'); await page.locator('#entry [type=submit]').click(); await expect(page.locator('#entry .error')).toContainText('Can\'t reach the family sheet'); await expect(page.locator('#f-n')).toHaveValue('Both sinks');
  script.refuse(null); await page.locator('#entry [type=submit]').click(); await expect(title(page)).toHaveText('My work'); const sent = script.sent('addEntry'); expect(sent).toHaveLength(2); expect(sent[1].id, 'the same number both times, so it can’t be saved twice').toBe(sent[0].id); errors.length = 0;
});
test('a new address in config.js arrives without an update, and is kept for later', async ({ page, context, site }) => {
  await site.open(page); await site.ready(page); site.edit('config.js', /$/, '\nwindow.newer = 1;\n'); await page.reload(); await expect(title(page)).toHaveText('Review work'); expect(await page.evaluate(() => window.newer)).toBe(1); await context.setOffline(true); await page.reload(); expect(await page.evaluate(() => window.newer)).toBe(1);
});
test('Help, Appearance and the other shared screens work without a signal', async ({ page, context, site }) => { await site.open(page, 'P1'); await site.ready(page); await context.setOffline(true); for (const name of ['Colors and text size', 'What’s new', 'Put it on your phone', 'About this app']) { await more(page, name); await expect(kit(page).locator('h2')).toBeVisible(); await page.keyboard.press('Escape'); } });

test('Chromium says the app can be installed', async ({ page, context, site }) => {
  await site.open(page); await site.ready(page); const tools = await context.newCDPSession(page), { errors, data: text } = await tools.send('Page.getAppManifest'); expect(errors).toEqual([]); expect(JSON.parse(text).name).toBe('Chore Pay');
  const { installabilityErrors } = await tools.send('Page.getInstallabilityErrors'); expect(installabilityErrors.map(e => e.errorId).filter(id => id !== 'in-incognito')).toEqual([]); // tests always run in a private window
});

test('once signed in, only the family’s own script is asked', async ({ page, site }) => { const asked = []; page.on('request', r => { if (r.url().startsWith('http')) asked.push(r.url()); }); await site.open(page); await site.ready(page); for (const t of ['Calendar', 'Pay', 'Reports', 'Review']) await go(page, t); expect(asked.length).toBeGreaterThan(5); expect([...new Set(asked.filter(u => !new URL(u).pathname.startsWith(`/${FOLDER}/`)))]).toEqual([site.script]); });
