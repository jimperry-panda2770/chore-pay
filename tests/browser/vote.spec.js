'use strict';
// Voting on ideas, with a pretend list. The real script is never asked.
const { test, expect, saved, raw, kit, more, answer } = require('./site.js'), { ideas } = require('../samples.js');
const INBOX = 'https://script.google.com/', thumb = (page, idea, way) => kit(page).getByRole('group', { name: idea }).getByRole('button', { name: way, exact: true }), sendIt = page => kit(page).getByRole('button', { name: 'Send my votes' }).click();
const votes = got => got.map(g => JSON.parse(g.body)).filter(m => m.act === 'vote'), box = (page, k) => saved(page, `chore-pay.${k}`), finished = page => page.locator('dialog.working');
const openVote = page => more(page, 'Vote on ideas');

test('nothing is asked or sent until someone opens it', async ({ page, site }) => { await site.open(page); await more(page, 'About this app'); await page.waitForTimeout(400); expect(site.outside).toEqual([]); expect(await box(page, 'voter')).toBeNull(); });

test('vote within the limit, and send only thumbs and a random number', async ({ page, site }) => {
  const got = await answer(page, INBOX, () => ideas()); await site.open(page, 'P1'); await openVote(page); await expect(kit(page)).toContainText('2 of 2 thumbs up left.'); await sendIt(page); await expect(kit(page).locator('#vl [role=alert]')).toHaveText('Tap a thumb first.');
  await thumb(page, 'A louder chime', 'Thumbs up').click(); await thumb(page, 'A bigger clock', 'Thumbs up').click(); await thumb(page, 'More pictures', 'Thumbs up').click(); await expect(kit(page).locator('#vl [role=alert]')).toContainText('You’ve used all 2'); await expect(thumb(page, 'More pictures', 'Thumbs up')).toHaveAttribute('aria-pressed', 'false');
  await thumb(page, 'A bigger clock', 'Thumbs up').click(); await expect(kit(page)).toContainText('1 of 2 thumbs up left.'); await thumb(page, 'More pictures', 'Thumbs down').click(); await sendIt(page); await expect(finished(page)).toContainText('Your votes are in.');
  const [m, ...rest] = votes(got); expect(rest).toEqual([]); expect(Object.keys(m).sort()).toEqual(['act', 'app', 'id', 'phone', 'votes']); expect(m).toMatchObject({ app: 'chore-pay', votes: { a: 'up', c: 'down' } }); expect(got.map(g => g.body).join()).not.toMatch(/Fern|Moss|dishes|kite|token/i); expect(await raw(page, site.key)).toBe('made-up-token');
});

test('sent votes are remembered, and can be changed', async ({ page, site }) => {
  const got = await answer(page, INBOX, () => ideas()); await site.open(page, 'P1', undefined, { more: { 'chore-pay.votes': '{"a":"up"}', 'chore-pay.voter': '"made-up-number"' } }); await openVote(page); await expect(thumb(page, 'A louder chime', 'Thumbs up')).toHaveAttribute('aria-pressed', 'true'); await sendIt(page); await expect(kit(page)).toContainText('These are the votes you already sent.');
  await thumb(page, 'A louder chime', 'Thumbs down').click(); await sendIt(page); await expect(finished(page)).toContainText('Your votes are in.'); expect(votes(got)).toHaveLength(1); expect(votes(got)[0]).toMatchObject({ phone: 'made-up-number', votes: { a: 'down' } });
});

test('without a signal, votes wait and only the newest are sent', async ({ page, site, errors }) => {
  let signal = true; const got = await answer(page, INBOX, () => (signal ? ideas() : 'offline')); await site.open(page, 'P1'); await openVote(page); signal = false; await thumb(page, 'A louder chime', 'Thumbs up').click(); await sendIt(page); await expect(finished(page)).toContainText('Your votes will be sent later'); expect(await box(page, 'votes.wait')).toEqual({ a: 'up' });
  await page.reload(); await openVote(page); await expect(kit(page)).toContainText('this is the last list this phone saw'); await thumb(page, 'More pictures', 'Thumbs down').click(); await sendIt(page); await expect(finished(page)).toContainText('sent later'); const before = votes(got).length;
  signal = true; await page.reload(); await expect.poll(() => box(page, 'votes.wait')).toBeNull(); expect(votes(got)).toHaveLength(before + 1); expect(votes(got).at(-1).votes).toEqual({ a: 'up', c: 'down' }); errors.length = 0;
});

test('a refusal is shown, and the earlier votes stay', async ({ page, site }) => {
  await answer(page, INBOX, n => (n === 1 ? ideas() : { ok: false, error: 'Voting is closed.' })); await site.open(page, 'P1', undefined, { more: { 'chore-pay.votes': '{"a":"up"}' } }); await openVote(page); await thumb(page, 'More pictures', 'Thumbs down').click(); await sendIt(page); await expect(finished(page)).toContainText('Voting is closed.'); expect(await box(page, 'votes')).toEqual({ a: 'up' });
});

test('votes that weren’t sent are kept, and the person is told', async ({ page, site }) => { await answer(page, INBOX, () => ideas()); await site.open(page, 'P1'); await openVote(page); await thumb(page, 'A louder chime', 'Thumbs up').click(); await page.keyboard.press('Escape'); await expect(page.locator('#ktoast.on')).toContainText('not sent yet'); await page.reload(); await openVote(page); await expect(thumb(page, 'A louder chime', 'Thumbs up')).toHaveAttribute('aria-pressed', 'true'); });

test('planned and live ideas are shown, without thumbs', async ({ page, site }) => { await answer(page, INBOX, () => ideas()); await site.open(page, 'P1'); await openVote(page); await kit(page).locator('.vtabs label', { hasText: 'Planned' }).click(); await expect(kit(page).locator('.idea')).toHaveText('A weekly look backPlanned for version 9.0.0'); await kit(page).locator('.vtabs label', { hasText: 'Now live' }).click(); await expect(kit(page).locator('.idea')).toHaveText('A plain comment choiceAdded in version 1.2.0'); await expect(kit(page).locator('.thumbs')).toHaveCount(0); });

test('a bad answer can’t run code or break the screen', async ({ page, site }) => {
  const nasty = '<img src=x onerror="document.title=1">'; await answer(page, INBOX, () => ({ ok: true, ideas: { limit: 'lots', now: [null, 7, { id: 'z' }, { id: '"><b>', idea: nasty, group: nasty, more: { x: 1 } }], planned: 'none', live: null } })); await site.open(page, 'P1'); await openVote(page); await expect(kit(page).locator('.idea h4')).toHaveText([nasty]); await expect(kit(page).locator('#vl img')).toHaveCount(0); await expect(page).toHaveTitle('Home - Chore Pay'); await expect(kit(page)).toContainText('1 of 1 thumbs up left.');
});

test('with no signal and no earlier list, it says so', async ({ page, site, errors }) => { await answer(page, INBOX, () => 'offline'); await site.open(page, 'P1'); await openVote(page); await expect(finished(page)).toContainText('Couldn’t get the ideas.'); errors.length = 0; });
