'use strict';
/* Gives every test its own copy of the app, on its own address, in a folder like GitHub Pages uses.
   The copy can be changed while the app is open, which is how a published update looks to a phone. */
const base = require('@playwright/test'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { serve } = require('../../scripts/serve.js'), { readApp } = require('../../scripts/project.js');
const ROOT = path.join(__dirname, '..', '..'), APP = readApp(ROOT), FOLDER = 'chore-pay', KEY = 'chorepay.token';
const { NOON, TOKEN, family } = require('../samples.js'), { pretend } = require('./family.js');
const { expect } = base;
const OPEN = { 'Access-Control-Allow-Origin': '*' };
// Google's sign-in button, pretended. Tapping it hands over a made-up note.
const GOOGLE = `window.google = { accounts: { id: { initialize(o) { this.o = o; window.asked = o.client_id; }, renderButton(box) { const b = document.createElement('button'); b.textContent = 'Sign in with Google'; b.onclick = () => this.o.callback({ credential: window.note || 'made-up-note' }); box.append(b); }, disableAutoSelect() { window.forgotten = true; } } } };`;
const SKIP = /^(node_modules|\.git|test-results|playwright-report|docs)([\\/]|$)/;

const test = base.test.extend({
  // Every page is watched for errors and blocked content. A test that expects some can empty the list.
  errors: [async ({ context }, use) => {
    const errors = [];
    const watch = page => { page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };
    context.on('page', watch);
    await use(errors);
    base.expect(errors, 'errors in the page').toEqual([]);
  }, { auto: true }],

  site: async ({ context, errors }, use) => {
    void errors;
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-site-')), broken = new Set(), outside = [];
    fs.cpSync(ROOT, root, { recursive: true, filter: from => !SKIP.test(path.relative(ROOT, from)) });
    const server = await serve({ getRoot: () => root, folder: FOLDER, answer: name => (broken.has(name) ? 500 : 0) });
    // Nothing in a test may reach the internet. Any attempt is written down.
    // The app's own security policy stops outside requests too, and a blocked one shows up as an error.
    await context.route(url => url.origin !== new URL(server.url).origin && /^https?:/.test(url.href), route => { outside.push({ url: route.request().url(), body: route.request().postData() }); return route.abort(); });

    const site = {
      url: server.url, root, broken, outside, app: APP,
      edit(name, from, to) { const file = path.join(root, name), text = fs.readFileSync(file, 'utf8'), next = text.replace(from, to); if (next === text) throw new Error(`Nothing changed in ${name}`); fs.writeFileSync(file, next); },
      // Publishes a new version, the way a release would.
      publish(version, main = 'Something new.') {
        site.edit('version.js', /\n {2}version: '[^']+'/, `\n  version: '${version}'`);
        site.edit('version.js', 'notes: [', `notes: [\n    { version: '${version}', date: 'January 1, 2027', main: '${main}', items: ['${main}'] },`);
      },
      // Opens the app at a fixed day and time, already signed in. as: P0 is the parent, P1 and P2 are children, null is nobody.
      // tour: true shows the walkthrough, as on a new phone. more: other things already on the device.
      // Gives back the pretend script, which knows what it was asked and what the family has now.
      async open(page, as = 'P0', start = family(), { more = {}, tour = false } = {}) {
        const script = pretend(start, as || undefined); await page.context().route(url => url.href === site.script, route => { const r = script.answer(route.request().postData()); return r === 'offline' ? route.abort() : r instanceof Promise ? r.then(x => route.fulfill({ json: x, headers: OPEN })) : route.fulfill({ json: r, headers: OPEN }); });
        await page.context().route('https://accounts.google.com/**', route => route.fulfill({ contentType: 'text/javascript', body: GOOGLE }));
        await page.clock.install({ time: new Date(NOON) }); await page.goto(`${server.url}icon-192.png`);
        await page.evaluate(([k, t, m]) => { if (t) localStorage.setItem(k, t); for (const [n, v] of Object.entries(m)) localStorage.setItem(n, v); }, [KEY, as && TOKEN, { ...(tour ? {} : { 'chorepay.tour.P0': '1', 'chorepay.tour.P1': '1', 'chorepay.tour.P2': '1', 'chore-pay.tasks': JSON.stringify(Object.fromEntries((APP.tasks || []).map(t => [t.id, 'before']))) }), ...more }]);
        await page.goto(server.url); await page.locator('#app h1').first().waitFor(); await page.waitForTimeout(80); return script;
      },
      // The address of the family's script, from config.js. Nothing in a test really goes there.
      script: /'(https:[^']+\/exec)'/.exec(fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8'))[1],
      // Waits until the app is saved on the device and in charge of its own page.
      ready: page => page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true })); }),
      key: KEY
    };
    await use(site);
    base.expect(outside, 'requests to other websites').toEqual([]);
    await server.close(); fs.rmSync(root, { recursive: true, force: true });
  }
});

const raw = (page, key) => page.evaluate(k => localStorage.getItem(k), key), saved = async (page, key) => JSON.parse(await raw(page, key));
const everything = page => page.evaluate(() => ({ ...localStorage }));
// The app has two kinds of pop-ups: its own, and the kit's for More, Help and the look. Feedback opens on top of either.
const sheet = page => page.locator('dialog#sheet'), kit = page => page.locator('dialog#ksheet'), feed = page => page.locator('dialog#kfeed'), party = page => page.locator('dialog#party'), busy = page => page.locator('dialog.working'), title = page => page.locator('main h1');
// The final message covers the screen for a moment. This closes it, the way waiting would.
const settle = async page => { await page.waitForTimeout(60); await expect(busy(page).and(page.locator('[data-look=on][open]'))).toHaveCount(0, { timeout: 20_000 }); await page.evaluate(() => { if (!Working.on) Working.off(); }); };
const go = async (page, tab) => { await page.locator('nav.tabs button', { hasText: tab }).click(); };
const more = async (page, name) => { await go(page, 'More'); if (name) await kit(page).locator('.line', { hasText: name }).first().click(); };
// A button, by the words on it, in the open pop-up, or on the screen behind it. Then waits until whatever it does is finished.
const tap = async (page, name, exact = true) => { const box = await party(page).isVisible() ? party(page) : await kit(page).isVisible() ? kit(page) : await sheet(page).isVisible() ? sheet(page) : page.locator('#app'); await box.locator('button', { hasText: name instanceof RegExp ? name : exact ? new RegExp(`^\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`) : name }).first().click(); await settle(page); };
const card = (page, text) => page.locator('main .ledger > li', { hasText: text }), row = (page, text) => sheet(page).locator('.ledger > li', { hasText: text }), problem = page => sheet(page).locator('.error');

// Answers from outside services, made up here. Nothing in a test reaches the real ones.
const answer = async (page, address, reply) => { const got = []; await page.context().route(`${address}**`, route => { got.push({ url: route.request().url(), body: route.request().postData() }); const r = reply(got.length); return r === 'offline' ? route.abort() : route.fulfill({ json: r, headers: { 'Access-Control-Allow-Origin': '*' } }); }); return got; };

module.exports = { test, expect, APP, ROOT, FOLDER, KEY, raw, saved, everything, sheet, kit, feed, party, busy, title, settle, go, more, tap, card, row, problem, answer };
