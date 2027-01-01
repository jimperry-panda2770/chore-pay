'use strict';
// Show me around, for the parent and for a child: the title and buttons on one line, and Back and Next that stay put.
const { test, expect, sheet, kit, feed, party, settle, raw } = require('./site.js'), { family, seen } = require('../samples.js');
const head = page => kit(page).locator('.step h3'), foot = (page, name) => kit(page).locator('.foot').getByRole('button', { name, exact: true }), spots = page => kit(page).locator('.foot').evaluate(f => [...f.children].map(e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width].map(Math.round); }));
const around = async page => { await settle(page); await page.locator('header.top [data-do=help]').click(); await kit(page).getByRole('button', { name: 'Show me around' }).click(); };

for (const [who, as, steps] of [['the parent', 'P0', 5], ['a child', 'P1', 4]]) test(`every step for ${who}, with Back and Next staying put`, async ({ page, site }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await site.open(page, as); await around(page); const was = await spots(page);
  for (let i = 1; i < steps; i++) { expect(await spots(page), `step ${i}`).toEqual(was); await expect(kit(page).locator('.foot p')).toHaveText(`${i} of ${steps}`); await foot(page, 'Next').click(); }
  await expect(kit(page).locator('.foot p')).toHaveText(`${steps} of ${steps}`); await expect(kit(page).getByRole('button', { name: 'Set up the app' })).toHaveCount(0); await foot(page, 'Back').click(); expect(await spots(page)).toEqual(was); await foot(page, 'Next').click(); await foot(page, 'Finish').click(); await expect(kit(page)).toBeHidden();
});
test('a child sees it once by itself, however it is closed', async ({ page, site }) => {
  await site.open(page, 'P1', seen(family()), { tour: true }); await expect(head(page)).toHaveText('See what you\'ve earned'); expect(await raw(page, 'chorepay.tour.P1')).toBeNull();
  await kit(page).locator('.bar').getByRole('button', { name: 'Close' }).click(); await expect.poll(() => raw(page, 'chorepay.tour.P1')).toBe('1'); await page.reload(); await settle(page); await page.waitForTimeout(400); await expect(kit(page)).toBeHidden();
});
test('a new payment comes first, and then the walkthrough', async ({ page, site }) => {
  await site.open(page, 'P2', family(), { tour: true }); await expect(party(page)).toBeVisible(); await expect(kit(page)).toBeHidden(); await page.evaluate(() => document.querySelector('dialog#party').close()); await expect(head(page)).toHaveText('See what you\'ve earned'); await expect(sheet(page)).toBeHidden();
});
test('the phone’s Back button closes it, and feedback opens over a step without losing it', async ({ page, site }) => {
  await site.open(page, 'P1'); await around(page); await foot(page, 'Next').click(); const was = await head(page).textContent(); await kit(page).getByRole('button', { name: 'Feedback' }).click(); await expect(feed(page)).toBeVisible(); await feed(page).getByRole('button', { name: 'Cancel' }).click(); await expect(head(page)).toHaveText(was); await page.goBack({ waitUntil: 'commit' }).catch(() => {}); await expect(kit(page)).toBeHidden(); await expect(page.locator('main h1')).toBeVisible();
});
for (const width of [320, 360, 390]) for (const text of ['normal', 'large', 'xl', 'xxl']) test(`the title and top buttons are on one line, ${width} wide, ${text} words`, async ({ page, site }) => {
  await page.addInitScript(() => { self.speechSynthesis.getVoices = () => [{ localService: true, lang: 'en-US', name: 'Made up' }]; }); // as on a phone with its own voice
  await page.setViewportSize({ width, height: 700 }); await site.open(page, 'P1', family(), { more: { 'chore-pay.look': JSON.stringify({ text }) } }); await around(page);
  const bar = await kit(page).locator('.bar').evaluate(b => { const t = b.querySelector('h2'), words = document.createRange(); words.selectNodeContents(t); const r = [...b.querySelectorAll('button')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect()); return { text: document.documentElement.dataset.text, lines: words.getClientRects().length, cut: t.scrollWidth > t.clientWidth, buttons: r.length, rows: new Set(r.map(x => Math.round(x.top))).size, small: r.some(x => x.width < 44 || x.height < 44), inside: r.every(x => x.right <= innerWidth) }; });
  expect(bar).toEqual({ text, lines: 1, cut: false, buttons: 3, rows: 1, small: false, inside: true }); await expect(head(page)).toBeInViewport({ ratio: 1 }); await expect(foot(page, 'Next')).toBeInViewport({ ratio: 1 });
});
