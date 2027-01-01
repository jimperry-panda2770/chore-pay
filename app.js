'use strict';
(() => {
const VERSION = self.APP.version; // set in version.js
const SCRIPT = 9; // the oldest Code.gs version this app works with
const URL_ = window.CHORE_PAY_URL || '';
const KEY = 'chorepay.token', QUIET = 'chorepay.quiet', LAST = 'chorepay.version';
const REST = 30; // days without opening the app before it asks people to sign in again
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage blocked */ } }
};
const $ = s => document.querySelector(s);
const app = $('#app'), sheet = $('#sheet'), party = $('#party');
if (Kit.unused(REST)) store.set(KEY, null);
let token = store.get(KEY), S = null, tab = 'home', busy = false, showAll = false, report = null, submit = null, loadedAt = 0, lastTap = null;
let F = {}, filterOpen = false, month = '', asList = false, addDate = '';

/* ---------- Small helpers ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = c => (c < 0 ? '-' : '') + '$' + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cash = c => `<span class="money">${money(c)}</span>`;
const day = (d, o = { weekday: 'short', month: 'short', day: 'numeric' }) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', o);
const longDay = d => day(d, { month: 'long', day: 'numeric', year: 'numeric' });
const newId = p => p + '-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
const sum = (list, k = 'pay') => list.reduce((t, x) => t + x[k], 0);
const by = (list, id) => list.find(x => x.id === id);
const kid = id => (S.people && by(S.people, id)?.name) || S.me.name;
const counts = e => e.status !== 'Denied' && e.status !== 'Assigned';
const logged = () => S.entries.filter(e => e.status !== 'Assigned');
const todo = () => S.entries.filter(e => e.status === 'Assigned').sort(oldFirst);
const late = e => e.status === 'Assigned' && e.date < S.today;
const LABEL = { Assigned: 'Assigned', Pending: 'Waiting for review', Question: 'Needs your answer', Approved: 'Approved', Denied: 'Not approved', Paid: 'Paid' };
const label = s => s === 'Question' && S.me.admin ? 'Waiting for their answer' : LABEL[s];
const amount = e => e.unit === 'hour' ? `${e.hours} hr at ${money(e.rate)}` : 'Flat amount';
const rateText = r => money(r.rate) + (r.unit === 'hour' ? ' per hour' : ' flat');
const WAYS = ['Cash', 'Check', 'Other'];
// A split payment has parts, such as { Cash: 2000, Check: 5500 }
const methodText = p => p.parts ? WAYS.filter(m => p.parts[m]).map(m => `${m}${m === 'Check' && p.check ? ' #' + p.check : ''} ${money(p.parts[m])}`).join(' + ') : p.method + (p.check ? ' #' + p.check : '');
// When the list shows only cash or checks, a split payment counts just that part
const partOf = p => F.method && p.parts ? p.parts[F.method] || 0 : p.amount;
const oldFirst = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
const newFirst = list => list.slice().sort(oldFirst).reverse();
const soundText = () => store.get(QUIET) ? 'Sound is off' : 'Sound is on';
function toast(t) { const el = $('#toast'); el.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => { el.textContent = ''; }, 4500); }

function rateFor(workId, personId, date) {
  let best = null;
  for (const r of S.rates) {
    if (r.workId !== workId || r.from > date || (r.personId && r.personId !== personId)) continue;
    if (!best || (!!r.personId === !!best.personId ? r.from > best.from : !!r.personId)) best = r;
  }
  return best;
}

/* ---------- Steps, checked off as the work is done ---------- */
// Checks go onto the phone right away, then to the family's records a moment later, so a lost signal doesn't lose them.
const CHECKS = 'chorepay.checks', canStep = () => (S?.version || 0) >= 8;
let checks = {}, checkTimer = 0; try { checks = JSON.parse(store.get(CHECKS)) || {}; } catch { /* damaged */ }
const keepChecks = () => store.set(CHECKS, Object.keys(checks).length ? JSON.stringify(checks) : null);
const workSteps = id => by(S.work, id)?.steps || [];
const stepsOf = e => { const l = e.steps?.length ? e.steps : e.status === 'Assigned' ? Steps.fresh(workSteps(e.workId)) : []; return checks[e.id] && !S.me.admin ? Steps.tick(l, checks[e.id]) : l; };
function checkOff(id, ticked) { checks[id] = ticked; keepChecks(); clearTimeout(checkTimer); checkTimer = setTimeout(sendChecks, 1200); }
async function sendChecks() {
  clearTimeout(checkTimer); if (!S || S.me.admin || busy) return;
  for (const [id, ticked] of Object.entries(checks)) {
    const e = by(S.entries, id), at = loadedAt; if (!e || (e.status !== 'Assigned' && e.status !== 'Question')) { delete checks[id]; keepChecks(); continue; }
    try { const d = await send('saveSteps', { id, ticked }); if (checks[id] === ticked) { delete checks[id]; keepChecks(); } if (!busy && loadedAt === at) { S = d; loadedAt = Date.now(); if (!sheet.open && !party.open) draw(true); } }
    catch { return; } // tried again after the next check, or when the app is opened
  }
}

/* ---------- Talking to the family Google Sheet ---------- */
async function send(action, body = {}) {
  let r;
  try {
    r = await fetch(URL_, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, action, token }) });
    r = await r.json();
  } catch { throw new Error('Can\'t reach the family sheet. Check your connection and try again.'); }
  if (!r.ok) { if (r.signOut) { signOut(); } throw new Error(r.error); }
  const state = r.data.state || r.data;
  self.ROLE = state.me.admin ? 'admin' : 'user';
  state.goals ||= [];
  state.feedback ||= [];
  return r.data;
}
function setBusy(on) { busy = on; document.body.classList.toggle('busy', on); document.querySelectorAll('button[type=submit], .act').forEach(b => { b.disabled = on; }); }
// Buttons are rebuilt after every change, so put the reader back where they were.
const tapOf = b => b && b.dataset.do ? { do: b.dataset.do, id: b.dataset.id, tab: b.dataset.tab } : null;
function focusOn(t) {
  const same = t ? [...app.querySelectorAll('[data-do]')].filter(b => b.dataset.do === t.do) : [];
  const el = same.find(b => b.dataset.id === t.id && b.dataset.tab === t.tab) || same[0] || app.querySelector('h1');
  el?.focus({ preventScroll: el.tagName === 'H1' });
}
// Runs one change, then redraws. Returns true if it worked.
// after runs once the final message has gone, so what it opens can't hide the message.
async function change(action, body, done, errorAt, after) {
  if (busy) return false;
  const tapped = lastTap;
  errorAt ||= sheet.open ? sheet.querySelector('.error') : null;
  setBusy(true); Working.show('Saving…', true);
  if (errorAt) errorAt.textContent = '';
  try {
    S = await send(action, body); loadedAt = Date.now();
    if (sheet.open) sheet.close();
    draw(); Working.done((typeof done === 'function' ? done() : done) || 'Saved.', () => { if (sheet.open || party.open) return; if (after) after(); else focusOn(tapped); });
    return true;
  } catch (e) {
    if (errorAt && errorAt.isConnected) { Working.off(); errorAt.textContent = e.message; } else Working.fail(e.message);
    return false;
  } finally { setBusy(false); }
}
async function refresh(quiet) {
  if (busy || !token) return;
  if (!quiet) Working.show('Checking for changes…');
  const greet = () => { if (!sheet.open && !party.open) { celebrateNew(); welcome(); } };
  try { S = await send('load'); loadedAt = Date.now(); if (!sheet.open && !party.open) draw(true); if (quiet) greet(); sendChecks(); if (!quiet) Working.done('Up to date.', greet); }
  catch (e) { if (!quiet) Working.off(); if (!S && token) { app.innerHTML = `<div class="signin">${Kit.talkBtn('rd corner')}${pig('')}<h1>Can't open right now</h1><p class="error" role="alert">${esc(e.message)}</p><div class="row"><button class="btn main" data-do="retry">Try again</button></div></div>`; markFixed(app); } else if (quiet) toast(e.message); else Working.fail(e.message); }
}
function signOut() { clearTimeout(checkTimer); checks = {}; keepChecks(); GoogleIn.forget(); self.ROLE = ''; token = null; S = null; F = {}; report = null; month = ''; store.set(KEY, null); if (sheet.open) sheet.close(); if (party.open) party.close(); Kit.close(); drawSignIn(); }

/* ---------- The picture for feedback ---------- */
// The app's own words that never change. Only these show in the picture, and only these name a screen in feedback. Everything else is covered.
// A new heading or button is covered until it's added here. Never add a name, a kind of work, an amount or anything a person typed.
const FIXED = new Set(['Chore Pay', 'Home', 'Add work', 'Calendar', 'My work', 'More', 'Review', 'Pay', 'Reports', 'Set up', 'Review work', 'My payments', 'App requests',
  'Assigned to you', 'Add again for today', 'Waiting for review', 'Paid so far', 'Saving for', 'Latest work', 'Total earned', 'Entries', 'Payments', 'Payments made', 'Planned', 'Earned', 'Already paid', 'Earned in these dates', 'Paid in these dates', 'Owed today', 'By child', 'By kind of work', 'Approved work', 'New app requests', 'Work to review', 'Waiting for their answer', 'Reviewed, not paid', 'Needs your answer', 'Work you logged', 'Open', 'Finished', 'Finish setting up', 'Time to review and pay',
  'Children', 'Your sign-in', 'Work and rates', 'Reminder to review and pay', 'Rates', 'Set a new rate',
  'I did it', 'One chore at a time', 'Show one at a time', 'All done for now', 'Paste a list', 'Make steps', 'Mark done', 'Edit', 'Remove', 'Approve', 'Ask a question', 'Deny', 'Review again', 'Answer', 'Change', 'Change answer', 'Update', 'Add a savings goal', 'Add a child', 'Add a kind of work', 'Add work for a child', 'Assign work', 'Month', 'List', 'Filter', 'Clear filters', 'Pay stub', 'See details', 'Undo payment', 'Print or save as PDF', 'Download spreadsheet (CSV)', 'Save reminder', 'Save changes', 'Send a request', 'Show me how', 'Later', 'Continue setup', 'Hide this', 'Back to this month', 'Close',
  'Child', 'Kind of work', 'Progress', 'From', 'To', 'How it was paid', 'What did you do?', 'Date',
  'Answer this request', 'Deny this entry', 'Send back', 'Mark this done', 'Update your goal', 'What did you do with it?', 'Change this entry', 'Answer the question', 'Remove assigned work', 'Remove this request?', 'Remove this goal?', 'Remove this entry?', 'Not done yet?', 'Undo this payment?', 'Sign out?', 'Your children', 'Pay reminder',
  'Sign in', 'Name', 'Code', 'Help with signing in', 'Can\'t open right now', 'Try again', 'You got paid!', 'Your payment', 'Open my payment', 'Done',
  'Help', 'For you to do', 'Colors and text size', 'Walkthrough', 'Show me around', 'Put it on your phone', 'What’s new', 'Vote on ideas', 'More of our apps', 'About this app', 'Refresh', 'Sign out']);
// Marks what may show, by comparing whole texts. A choice that can be ticked stays covered, because a tick can be private.
function markFixed(root) { for (const el of root.querySelectorAll('button, .btn, h1, h2, h3, label:not(:has(input)), legend, summary, dt, header .app, nav.tabs span, .line > span')) if (FIXED.has(el.textContent.trim())) el.setAttribute('data-safe', ''); }

/* ---------- The phone's Back button ---------- */
const firstTab = () => (S.me.admin ? ADMIN_TABS : KID_TABS)[0][0], depth = () => S && tab !== firstTab() ? 2 : 1;
// From any other screen it goes to the first one. Pop-ups are closed by back.js, which also asks before something typed is lost.
function goBack() {
  if (!S || tab === firstTab()) return false;
  const form = app.querySelector('#entry, #remind'), home = () => go(firstTab());
  if (form && Back.dirty(form)) Back.ask(home); else home();
  return true;
}

/* ---------- Piggy bank drawing ---------- */
function pig(text) {
  return `<svg class="pig" viewBox="0 0 320 235" ${text ? '' : 'aria-hidden="true"'} role="img" aria-label="${esc(text ? 'Piggy bank holding ' + text : '')}">
  <ellipse cx="156" cy="222" rx="112" ry="9" fill="#12302a" opacity=".14"/>
  <path d="M35 122c-22-3-24-27-9-28 11 0 9 14 0 12" fill="none" stroke="#a3324f" stroke-width="6" stroke-linecap="round"/>
  <path d="M78 176h38v38a6 6 0 0 1-6 6H86a6 6 0 0 1-6-6zM192 176h38l-2 38a6 6 0 0 1-6 6h-24a6 6 0 0 1-6-6z" fill="#e27993"/>
  <path d="M150 38c70 0 122 34 122 88 0 48-50 78-118 78S34 174 34 124c0-52 50-86 116-86z" fill="#f597ae"/>
  <path d="M262 92c20-4 38 6 40 28 2 24-14 38-36 34z" fill="#e27993"/>
  <ellipse cx="290" cy="116" rx="3.5" ry="7" fill="#7c2139"/><ellipse cx="290" cy="135" rx="3.5" ry="7" fill="#7c2139"/>
  <path d="M196 54c4-24 24-36 44-34 2 22-4 42-22 54z" fill="#e27993"/>
  <circle cx="244" cy="98" r="7" fill="#12302a"/><circle cx="246.500" cy="95.500" r="2.200" fill="#fff"/>
  <path d="M244 160c8 5 18 5 26-1" fill="none" stroke="#a3324f" stroke-width="5" stroke-linecap="round"/>
  <rect x="122" y="39" width="60" height="9" rx="4.500" fill="#7c2139"/>
  ${text ? `<text x="138" y="142" text-anchor="middle" font-size="${text.length > 8 ? 34 : 44}" font-weight="800" fill="#4a0f20">${esc(text)}</text>` : ''}</svg>`;
}

/* ---------- Sign in ---------- */
function drawSignIn() {
  document.title = 'Sign in - Chore Pay';
  if (!/^https?:/.test(URL_)) { app.innerHTML = `<div class="signin">${Kit.talkBtn('rd corner')}${pig('')}<h1>Almost ready</h1><p>Put your Google web app address in <b>config.js</b>. The README shows where to find it.</p></div>`; return; }
  app.innerHTML = `<main class="signin">${Kit.talkBtn('rd corner')}${pig('')}<h1>Chore Pay</h1>
  <div id="gbtn" class="gbtn" data-private></div><p id="gerr" class="error" role="alert"></p><p class="or">or use your code</p>
  <form id="signin"><div><label for="si-name">Name</label><input id="si-name" name="name" autocomplete="username" autocapitalize="words" required></div>
  <div><label for="si-code">Code</label><input id="si-code" name="code" type="password" autocomplete="current-password" required></div>
  <p class="error" role="alert"></p><button class="btn main big" type="submit">Sign in</button></form><p class="center"><button class="link" data-do="help">Help with signing in</button>${Kit.installed() ? '' : '<br><button class="link" type="button" data-k="install">Put it on your phone</button>'}<br><button class="link" type="button" data-k="look">Colors and text size</button></p></main>`;
  markFixed(app); Back.need(depth());
  GoogleIn.show($('#gbtn'), window.CHORE_PAY_GOOGLE, credential => signInWith('google', { credential }, $('#gerr')));
}
async function signInWith(action, what, at) {
  if (busy) return;
  setBusy(true); at.textContent = ''; Working.show('Signing in…');
  try { const d = await send(action, what); token = d.token; store.set(KEY, token); S = d.state; loadedAt = Date.now(); tab = ''; draw(); Working.done('You’re signed in.', () => { app.querySelector('h1').focus(); celebrateNew(); welcome(); }); }
  catch (e) { Working.off(); at.textContent = e.message; } finally { setBusy(false); }
}
// How a person can sign in, in words
const byCode = p => p.hasCode && p.codes !== false, canIn = p => byCode(p) || !!p.email;
const waysIn = p => !canIn(p) ? 'Needs a Google address or a code to sign in' : `Signs in with ${[p.email && 'Google', byCode(p) && 'a code'].filter(Boolean).join(' or ')}${p.email && !p.google ? '. Google not used yet' : ''}`;

/* ---------- Drawing screens ---------- */
const KID_TABS = [['home', 'Home'], ['add', 'Add work'], ['calendar', 'Calendar'], ['work', 'My work'], ['more', 'More']];
// Screens opened from a button instead of the bar at the bottom.
const EXTRA = { ideas: 'App requests', paid: 'Payments', setup: 'Set up' };
const ICO = { home: 'M4 11l8-7l8 7v9h-5v-6H9v6H4z', add: 'M12 5v14M5 12h14', calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', work: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3', review: 'M4 5h16v11H4zM8 20h8M9 10l2 2l4-4', pay: 'M12 3v18M16.500 7.500c-1-1.300-2.500-1.800-4.500-1.800c-2.600 0-4.300 1.200-4.300 3c0 4.200 9 2.300 9 6.600c0 1.900-1.800 3.100-4.600 3.100c-2.200 0-4-.7-5-2.200', reports: 'M5 20V11M12 20V4M19 20v-6', more: 'M5 12h.1M12 12h.1M19 12h.1' };
const ico = n => `<svg class="ico${n === 'more' ? ' fat' : ''}" viewBox="0 0 24 24" aria-hidden="true" data-safe><path d="${ICO[n]}"/></svg>`;
const TOOL = (act, name, pic) => `<button type="button" ${act} aria-label="${name}" title="${name}">${pic}</button>`;
const soundTool = () => TOOL('data-do="quiet"', store.get(QUIET) ? 'Turn sound on' : 'Turn sound off', Kit.icon('note', store.get(QUIET)));
const ADMIN_TABS = [['review', 'Review'], ['calendar', 'Calendar'], ['pay', 'Pay'], ['reports', 'Reports'], ['more', 'More']];
function draw(keep) {
  const tabs = S.me.admin ? ADMIN_TABS : KID_TABS;
  if (!EXTRA[tab] && !tabs.some(t => t[0] === tab) || tab === 'more' || (tab === 'setup' && !S.me.admin) || (tab === 'paid' && S.me.admin)) tab = tabs[0][0];
  // A quiet refresh must not wipe a form that is being filled in.
  if (keep && tab === 'add' && $('#entry')) return;
  const held = app.contains(document.activeElement) ? tapOf(document.activeElement) : null;
  const waiting = S.entries.filter(e => S.me.admin ? e.status === 'Pending' : e.status === 'Question' || (e.status === 'Assigned' && e.date <= S.today)).length;
  const badge = { review: waiting + S.feedback.filter(f => f.status === 'New').length, work: waiting };
  const y = scrollY;
  app.innerHTML = `<header class="top"><span class="who"><span class="app">Chore Pay</span>${esc(S.me.name)}</span><span class="tools">${S.me.admin ? '' : soundTool()}${TOOL('data-k="feedback"', 'Feedback', Kit.icon('talk'))}${TOOL('data-do="help"', 'Help', Kit.icon('help'))}</span></header>
  <main>${Kit.taskCard()}${SCREENS[tab]()}</main>
  <nav class="tabs" aria-label="Main">${tabs.map(([id, name]) => `<button data-do="tab" data-tab="${id}" ${id === 'more' ? 'aria-haspopup="dialog"' : ''} ${tab === id || (id === 'more' && EXTRA[tab]) ? 'aria-current="page"' : ''}>${ico(id)}<span>${name}</span>${!S.me.admin && id !== 'work' || !badge[id] ? '' : ` <span class="count">${badge[id]}<span class="sr"> need a look</span></span>`}</button>`).join('')}</nav>`;
  showResults(); nameButtons(app); navRoom(); Back.need(depth());
  document.title = (EXTRA[tab] || tabs.find(t => t[0] === tab)[1]) + ' - Chore Pay';
  if (keep) scrollTo(0, y);
  if (held) focusOn(held);
}
// The menu gets taller with large text, so leave room for however tall it is.
function navRoom() { document.documentElement.style.setProperty('--nav', ($('nav.tabs')?.offsetHeight || 0) + 'px'); }
addEventListener('resize', navRoom);
// "Edit" on its own says little to a screen reader, so add which record it belongs to.
function nameButtons(root) {
  markFixed(root);
  root.querySelectorAll('[data-name]').forEach(li => li.querySelectorAll('button').forEach(b => b.setAttribute('aria-label', b.textContent.trim() + ', ' + li.dataset.name)));
}
const title = t => `<div class="titled"><h1 tabindex="-1">${t}</h1>${Kit.readBtn()}</div>`;
const noteLine = (t, cls = '') => t ? `<p class="note small ${cls}">${esc(t)}</p>` : '';

const SCREENS = {
  home() {
    const owed = sum(S.entries.filter(e => e.status === 'Approved'));
    const waiting = sum(S.entries.filter(e => e.status === 'Pending' || e.status === 'Question'));
    const asks = S.entries.filter(e => e.status === 'Question'), next = todo();
    const again = [...new Set(newFirst(logged()).map(e => e.workId))].map(id => by(S.work, id)).filter(w => w?.active && rateFor(w.id, S.me.id, S.today)).slice(0, 3);
    return `${title('Hi, ' + esc(S.me.name))}
    <div class="bank">${pig(money(owed))}<p class="owed" data-read="${money(owed)}, approved and ready to be paid.">Approved and ready to be paid</p></div>
    ${S.feedback.some(f => !f.seen) ? '<div class="banner"><h2>Your app request has an answer</h2><div class="row"><button class="btn" data-do="ideas">See the answer</button></div></div>' : ''}
    ${asks.length ? `<div class="banner"><h2>${asks.length === 1 ? 'One entry needs' : asks.length + ' entries need'} your answer</h2><div class="row"><button class="btn" data-do="tab" data-tab="work">See my work</button></div></div>` : ''}
    ${next.length ? `<h2>Assigned to you</h2>${next.length > 1 ? '<button class="btn one-go" data-do="one">Show one at a time</button>' : ''}${todoList(next.slice(0, 3))}${next.length > 3 ? `<button class="btn" data-do="tab" data-tab="work">See all ${next.length} assigned</button>` : ''}` : ''}
    <button class="btn main big" data-do="tab" data-tab="add">Add work</button>
    ${again.length ? `<h2>Add again for today</h2><div class="row">${again.map(w => `<button class="btn act" data-do="again" data-id="${esc(w.id)}">${esc(w.name)} ${money(payFor(w))}</button>`).join('')}</div>` : ''}
    <dl class="sums"><div><dt>Waiting for review</dt><dd>${cash(waiting)}</dd></div><div><dt>Paid so far</dt><dd>${cash(sum(S.payments, 'amount'))}</dd></div></dl>
    <h2>Saving for</h2>${goalList(S.goals, true)}${S.goals.length < 5 ? '<button class="btn" data-do="goal">Add a savings goal</button>' : ''}
    <h2>Latest work</h2>${ledger(newFirst(logged()).slice(0, 4))}`;
  },
  add() { return `${title('Add work')}${entryForm(null)}`; },
  work() {
    let total = 0;
    logged().forEach(e => { if (counts(e)) total += e.pay; });
    return `${title('My work')}<dl class="sums"><div><dt>Total earned</dt><dd>${cash(total)}<span class="small soft">Counts work waiting for review</span></dd></div><div><dt>Entries</dt><dd>${logged().length}</dd></div></dl>${filterBar(['work', 'progress', 'dates'])}${resultsBox()}`;
  },
  paid() {
    return `${title('My payments')}<dl class="sums"><div><dt>Paid so far</dt><dd>${cash(sum(S.payments, 'amount'))}</dd></div><div><dt>Payments</dt><dd>${S.payments.length}</dd></div></dl>${S.payments.length ? filterBar(['method', 'dates']) : ''}${resultsBox()}`;
  },
  review() {
    return `${title('Review work')}${setupCard()}${reminder()}${newIdeas()}${filterBar(['child', 'work', 'progress', 'dates'])}${resultsBox()}`;
  },
  calendar() {
    return `${title('Calendar')}<button class="btn main big" data-do="${S.me.admin ? 'assign' : 'tab'}" data-tab="add">${S.me.admin ? 'Assign work' : 'Add work'}</button>
    <div class="switch" role="group" aria-label="Show as"><button class="btn" data-do="view" data-id="month" aria-pressed="${!asList}">Month</button><button class="btn" data-do="view" data-id="list" aria-pressed="${asList}">List</button></div>
    ${filterBar(S.me.admin ? ['child', 'work', 'progress', 'dates'] : ['work', 'progress', 'dates'])}${resultsBox()}`;
  },
  pay() {
    return `${title('Pay')}${reminder()}
    ${S.people.length ? `<ul class="ledger">${S.people.filter(p => p.active || owedTo(p.id)).map(p => {
      const owed = owedTo(p.id), wait = S.entries.filter(e => e.personId === p.id && (e.status === 'Pending' || e.status === 'Question'));
      return `<li data-name="${esc(p.name)}"><div class="line"><h2>${esc(p.name)}</h2><h2>${cash(owed)}</h2></div>${wait.length ? `<p class="small soft">${wait.length} more waiting for review (${money(sum(wait))}), not included</p>` : ''}${S.goals.filter(g => g.personId === p.id).map(g => `<p class="small soft">Saving for ${esc(g.name)}: ${money(g.saved)} of ${money(g.target)}</p>`).join('')}
      <div class="row">${owed ? `<button class="btn main" data-do="pay" data-id="${esc(p.id)}">Pay ${money(owed)}</button>` : '<span class="soft">Nothing owed</span>'}</div></li>`; }).join('')}</ul>` : '<p class="empty">Add your children under Set up first.</p>'}
    <h2>Payments made</h2>
    ${S.payments.length ? filterBar(['child', 'method', 'dates']) : ''}${resultsBox()}`;
  },
  reports() {
    if (!S.people.length) return `${title('Reports')}<p class="empty">Add your children under Set up first.</p>`;
    const r = report ||= { child: '', work: '', progress: '', from: S.today.slice(0, 4) + '-01-01', to: S.today };
    return `${title('Reports')}<form id="report" class="pair">${kidsFilter(r.child)}${workFilter(r.work)}${progressFilter(r.progress)}
    <div class="two"><div><label for="r-f">From</label><input id="r-f" type="date" name="from" value="${r.from}" required></div><div><label for="r-t">To</label><input id="r-t" type="date" name="to" value="${r.to}" required></div></div></form>
    <button class="link" data-do="clear">Clear filters</button>
    <div id="report-out">${reportBody(r)}</div><div class="row"><button class="btn main" data-do="print-report">Print or save as PDF</button><button class="btn" data-do="csv">Download spreadsheet (CSV)</button></div>`;
  },
  setup() {
    const now = w => rateFor(w.id, '', S.today);
    return `${title('Set up')}
    <h2>Children</h2>${S.people.length ? `<ul class="ledger">${S.people.map(p => `<li data-name="${esc(p.name)}"><div class="line"><span><b>${esc(p.name)}</b><br><span class="small soft">${!p.active ? 'Turned off' : waysIn(p)}</span></span><button class="btn" data-do="person" data-id="${esc(p.id)}">Edit</button></div></li>`).join('')}</ul>` : '<p class="empty">No children added yet.</p>'}
    <button class="btn main" data-do="person">Add a child</button>
    <h2>Your sign-in</h2><ul class="ledger"><li data-name="Your sign-in"><div class="line"><span><b>${esc(S.me.email || 'No Google address yet')}</b><br><span class="small soft">${S.me.codes === false ? 'Google only' : S.me.email ? S.me.google ? 'Google or your passcode' : 'Your passcode. Google not used yet' : 'Your passcode'}</span></span><button class="btn" data-do="mysignin">Edit</button></div></li></ul>
    <h2>Work and rates</h2><ul class="ledger">${S.work.map(w => `<li data-name="${esc(w.name)}"><div class="line"><span><b>${esc(w.name)}</b><br><span class="small soft">${!w.active ? 'Turned off' : (now(w) ? rateText(now(w)) + (now(w).unit === 'hour' ? ', ' + hoursText(w.hours) + ' each time' : '') : 'No rate yet today') + (w.steps?.length ? ', ' + w.steps.length + (w.steps.length === 1 ? ' step' : ' steps') : '')}</span></span><button class="btn" data-do="work" data-id="${esc(w.id)}">Edit</button></div></li>`).join('')}</ul>
    <button class="btn main" data-do="work">Add a kind of work</button>
    <h2>Reminder to review and pay</h2><form id="remind"><div class="two"><div><label for="w">Every how many weeks</label><input id="w" name="weeks" type="number" inputmode="numeric" min="1" max="26" value="${S.reminder.weeks}" required></div>
    <div><label for="n">Next reminder</label><input id="n" name="next" type="date" value="${esc(S.reminder.next)}" required></div></div>
    <label class="check"><input type="checkbox" name="email" ${S.reminder.email ? 'checked' : ''}><span>Also email me when it's due</span></label><p class="error" role="alert"></p><button class="btn main" type="submit">Save reminder</button></form>`;
  },
  ideas() {
    const list = S.feedback.slice().reverse(), isOpen = f => f.status === 'New' || f.status === 'Planned', now = list.filter(isOpen), past = list.filter(f => !isOpen(f));
    return `${title('App requests')}${S.me.admin ? '' : '<button class="btn main big" type="button" data-k="feedback">Send a request</button>'}
    ${list.length ? '' : `<p class="empty">${S.me.admin ? 'No requests yet. When a child sends one, it shows up on Review.' : 'You haven\'t sent any requests yet.'}</p>`}
    ${now.length ? `<h2>Open</h2><ul class="ledger">${now.map(ideaItem).join('')}</ul>` : ''}${past.length ? `<h2>Finished</h2><ul class="ledger">${past.map(ideaItem).join('')}</ul>` : ''}
    <button class="link" data-do="tab" data-tab="${S.me.admin ? 'review' : 'home'}">Back to ${S.me.admin ? 'Review' : 'Home'}</button>`;
  }
};
/* ---------- App requests ---------- */
const IDEA = { New: ['Pending', 'Waiting for an answer'], Planned: ['Assigned', 'Planned'], Done: ['Approved', 'Done'], Declined: ['Denied', 'Not now'] };
const KIND = { Idea: 'Idea', Problem: 'Something isn\'t working' };
const ideaItem = f => `<li data-name="${esc((S.me.admin ? kid(f.personId) + ', ' : '') + f.text.slice(0, 60))}"><h3>${S.me.admin ? esc(kid(f.personId)) + ': ' : ''}${esc(KIND[f.kind] || f.kind)}</h3><p class="small soft">${longDay(f.date)}</p><p class="note said">${esc(f.text)}</p>
  <p class="tag ${IDEA[f.status][0]}">${IDEA[f.status][1]}</p>${f.reply ? `<p class="note small from-admin said">${S.me.admin ? 'You wrote: ' : ''}${esc(f.reply)}</p>` : ''}
  ${S.me.admin ? `<div class="row"><button class="btn ${f.status === 'New' ? 'main' : ''}" data-do="answer" data-id="${esc(f.id)}">${f.status === 'New' ? 'Answer' : 'Change answer'}</button></div>` : f.status === 'New' ? `<div class="row"><button class="btn danger" data-do="dropidea" data-id="${esc(f.id)}">Remove</button></div>` : ''}</li>`;
function newIdeas() {
  const fresh = S.feedback.filter(f => f.status === 'New');
  return (fresh.length ? `<h2>New app requests</h2><ul class="ledger">${fresh.map(ideaItem).join('')}</ul>` : '') + (S.feedback.length ? '<button class="link" data-do="ideas">See all app requests</button>' : '') + (fresh.length ? '<h2>Work to review</h2>' : '');
}
function answerSheet(f) {
  open('Answer this request', `<p><b>${esc(kid(f.personId))}:</b> <span class="said">${esc(f.text)}</span></p><form><fieldset><legend>Your answer</legend><div class="choices">${['Planned', 'Done', 'Declined'].map(k => `<label><input type="radio" name="status" value="${k}" required ${f.status === k ? 'checked' : ''}>${IDEA[k][1]}</label>`).join('')}</div></fieldset>
  <div><label for="fr">Note <span class="hint">They will see this. Needed for Not now.</span></label><textarea id="fr" name="reply" maxlength="500">${esc(f.reply)}</textarea></div>
  <p class="error" role="alert"></p><button class="btn main big" type="submit">Send answer</button></form>`,
  form => change('answerFeedback', { id: f.id, updated: f.updated, ...Object.fromEntries(new FormData(form)) }, 'Answer sent.', errorOf(form)));
}
function showIdeas() {
  go('ideas');
  if (!S.me.admin && S.feedback.some(f => !f.seen)) { S.feedback.forEach(f => { f.seen = true; }); send('seenFeedback').catch(() => {}); }
}

/* ---------- Filters and the lists they change ---------- */
const PROGRESS = { Assigned: 'Assigned', Late: 'Past due', Pending: 'Waiting for review', Question: 'Needs an answer', Approved: 'Approved, not paid', Paid: 'Paid', Denied: 'Not approved' };
const PROGRESS_ON = { review: ['Pending', 'Question', 'Approved', 'Denied'], reports: ['Approved', 'Paid'] };
const options = (list, now, all) => `<option value="">${all}</option>` + list.map(([v, t]) => `<option value="${esc(v)}" ${v === now ? 'selected' : ''}>${esc(t)}</option>`).join('');
const pick = (name, text, opts) => `<div><label for="x-${name}">${text}</label><select id="x-${name}" name="${name}">${opts}</select></div>`;
const kidsFilter = now => pick('child', 'Child', options(S.people.map(p => [p.id, p.name]), now, 'All children'));
const workFilter = now => pick('work', 'Kind of work', options(S.work.map(w => [w.id, w.name]), now, 'All work'));
const progressFilter = now => pick('progress', 'Progress', options((PROGRESS_ON[tab] || Object.keys(PROGRESS)).map(k => [k, PROGRESS[k]]), now, tab === 'calendar' ? 'All except Not approved' : 'All'));
const filtering = () => Object.values(F).some(Boolean);
function filterBar(kinds) {
  const part = { child: () => kidsFilter(F.child), work: () => workFilter(F.work), progress: () => progressFilter(F.progress), method: () => pick('method', 'How it was paid', options(['Cash', 'Check', 'Other'].map(m => [m, m]), F.method, 'All')),
    dates: () => `<div><label for="x-from">From</label><input id="x-from" type="date" name="from" value="${F.from || ''}"></div><div><label for="x-to">To</label><input id="x-to" type="date" name="to" value="${F.to || ''}"></div>` };
  return `${tab === 'calendar' ? '' : `<div class="seek"><label class="sr" for="x-q">Search ${tab === 'pay' || tab === 'paid' ? 'payments' : 'work'}</label><input id="x-q" type="search" name="q" form="filters" autocomplete="off" placeholder="Search ${tab === 'pay' || tab === 'paid' ? 'payments' : 'work'}" value="${esc(F.q || '')}"></div>`}<details class="filters" ${filterOpen ? 'open' : ''}><summary>Filter</summary><form id="filters">${kinds.map(k => part[k]()).join('')}</form></details>
  <div class="found"><p id="found" role="status"></p><button class="link" data-do="clear" hidden>Clear filters</button></div>`;
}
const resultsBox = () => '<div id="results" class="stack"></div>';
const has = (...t) => { const q = (F.q || '').trim().toLowerCase(); return !q || q.split(/\s+/).every(w => t.join(' ').toLowerCase().includes(w)); };
const dateWords = d => `${longDay(d)} ${day(d)} ${day(d, { month: 'numeric', day: 'numeric', year: 'numeric' })}`;
const inDates = d => (!F.from || d >= F.from) && (!F.to || d <= F.to);
const fits = e => (!F.child || e.personId === F.child) && (!F.work || e.workId === F.work) && (!F.progress || (F.progress === 'Late' ? late(e) : e.status === F.progress)) && inDates(e.date) && has(kid(e.personId), e.work, e.note, e.reviewNote, label(e.status), dateWords(e.date), money(e.pay));
const paidFits = p => (!F.child || p.personId === F.child) && (!F.method || (p.parts ? p.parts[F.method] : p.method === F.method)) && inDates(p.date) && has(kid(p.personId), methodText(p), p.did, p.note, dateWords(p.date), money(p.amount));
const noMatch = '<p class="empty">Nothing matches. Try a different word or filter.</p>';
// Redraws only the list, so the filter being changed keeps its place.
function showResults() {
  const box = $('#results'); if (!box) return;
  const { html, shown, all, total, what } = RESULTS[tab]();
  box.innerHTML = html; nameButtons(box);
  // Before the first payment there is nothing to search, so there is no line that counts what was found.
  if ($('#found')) $('#found').textContent = `${filtering() ? `${shown} of ${all}` : all} ${all === 1 ? what.replace('entries', 'entry').replace('payments', 'payment') : what}, ${money(total)}`;
  const clear = app.querySelector('[data-do=clear]'); if (clear) clear.hidden = !filtering();
}
const payable = list => sum(list.filter(e => e.status !== 'Denied'));
const found = (html, list, all) => ({ html, shown: list.length, all: all.length, total: payable(list), what: 'entries' });
const RESULTS = {
  work() {
    let total = 0; const run = {};
    logged().sort(oldFirst).forEach(e => { if (counts(e)) total += e.pay; run[e.id] = total; });
    const all = S.entries.filter(fits), next = all.filter(e => e.status === 'Assigned').sort(oldFirst), list = newFirst(all.filter(e => e.status !== 'Assigned')), asks = list.filter(e => e.status === 'Question');
    const rest = list.filter(e => e.status !== 'Question'), some = showAll ? rest : rest.slice(0, 20);
    return found(!all.length && filtering() ? noMatch : `${asks.length ? `<h2>Needs your answer</h2>${ledger(asks, run)}` : ''}${next.length ? `<h2>Assigned to you</h2>${todoList(next)}` : ''}${(asks.length || next.length) && rest.length ? '<h2>Work you logged</h2>' : ''}${rest.length || !all.length ? ledger(some, run) : ''}
    ${rest.length > some.length ? `<button class="btn" data-do="all">Show all ${rest.length} entries</button>` : ''}`, all, S.entries);
  },
  paid() {
    const list = newFirst(S.payments.filter(paidFits));
    return { shown: list.length, all: S.payments.length, total: list.reduce((t, p) => t + partOf(p), 0), what: 'payments', html: list.length ? `<ul class="ledger">${list.map(p => `<li data-name="${esc(longDay(p.date) + ', ' + money(p.amount))}"><div class="line"><b>${longDay(p.date)}</b><b>${cash(p.amount)}</b></div>
      <p class="soft small">${esc(methodText(p))}</p>${p.did ? `<p class="note"><b>${esc(p.did)}</b></p>` : ''}${noteLine(p.note)}
      <div class="row"><button class="btn" data-do="did" data-id="${esc(p.id)}">${p.did || p.note ? 'Change my note' : 'What did you do with it?'}</button><button class="btn" data-do="stub" data-id="${esc(p.id)}">See details</button><button class="link" data-do="replay" data-id="${esc(p.id)}">Play the piggy bank</button></div></li>`).join('')}</ul>` : filtering() ? noMatch : '<p class="empty">No payments yet. When you get paid, it shows up here.</p>' };
  },
  review() {
    const open = S.entries.filter(e => e.status !== 'Assigned' && e.status !== 'Paid'), hits = open.filter(fits);
    const wait = hits.filter(e => e.status === 'Pending').sort(oldFirst), asked = newFirst(hits.filter(e => e.status === 'Question')), recent = newFirst(hits.filter(e => e.status === 'Approved' || e.status === 'Denied')).slice(0, showAll ? undefined : 20);
    return found(`${wait.length > 1 ? `<button class="btn main" data-do="allok">Approve all ${wait.length}${filtering() ? ' shown' : ''} (${money(sum(wait))})</button>` : ''}
    ${wait.length ? `<ul class="ledger">${wait.map(e => reviewItem(e, `<button class="btn main act" data-do="ok" data-id="${esc(e.id)}">Approve</button><button class="btn" data-do="ask" data-id="${esc(e.id)}">Ask a question</button><button class="btn danger" data-do="deny" data-id="${esc(e.id)}">Deny</button><button class="link" data-do="edit" data-id="${esc(e.id)}">Edit</button>`)).join('')}</ul>` : filtering() ? (hits.length ? '' : noMatch) : '<p class="empty">Nothing is waiting for review.</p>'}
    <button class="btn" data-do="addfor">Add work for a child</button>
    ${asked.length ? `<h2>Waiting for their answer</h2><ul class="ledger">${asked.map(e => reviewItem(e, `<button class="btn main act" data-do="ok" data-id="${esc(e.id)}">Approve</button><button class="btn danger" data-do="deny" data-id="${esc(e.id)}">Deny</button>`)).join('')}</ul>` : ''}
    ${recent.length ? `<h2>Reviewed, not paid</h2><ul class="ledger">${recent.map(e => reviewItem(e, `<button class="link act" data-do="reopen" data-id="${esc(e.id)}">Review again</button>`)).join('')}</ul>` : ''}`, hits, open);
  },
  pay() {
    const list = newFirst(S.payments.filter(paidFits));
    return { shown: list.length, all: S.payments.length, total: list.reduce((t, p) => t + partOf(p), 0), what: 'payments', html: `${list.length ? `<ul class="ledger">${list.map(p => `<li data-name="${esc(kid(p.personId) + ', ' + longDay(p.date))}"><div class="line"><b>${esc(kid(p.personId))}</b><b>${cash(p.amount)}</b></div><p class="soft small">${longDay(p.date)}, ${esc(methodText(p))}</p>
      ${p.did ? `<p class="note"><b>${esc(p.did)}</b></p>` : ''}${noteLine(p.note)}<div class="row"><button class="btn" data-do="stub" data-id="${esc(p.id)}">Pay stub</button><button class="link" data-do="undo" data-id="${esc(p.id)}">Undo payment</button></div></li>`).join('')}</ul>` : filtering() ? noMatch : '<p class="empty">No payments recorded yet.</p>'}` };
  },
  calendar() {
    month ||= S.today.slice(0, 7);
    const mine = S.entries.filter(e => e.date.slice(0, 7) === month), all = F.progress === 'Denied' ? mine : mine.filter(e => e.status !== 'Denied');
    const list = all.filter(fits).sort(oldFirst), pays = calPays().filter(p => p.date.slice(0, 7) === month);
    const planned = list.filter(e => e.status === 'Assigned');
    const html = `<div class="monthbar"><button class="btn" data-do="month" data-id="-1" aria-label="Previous month">‹</button><h2 aria-live="polite">${day(month + '-01', { month: 'long', year: 'numeric' })}</h2><button class="btn" data-do="month" data-id="1" aria-label="Next month">›</button></div>
    ${month === S.today.slice(0, 7) ? '' : '<button class="link" data-do="month" data-id="0">Back to this month</button>'}
    ${asList ? monthList(list, pays) : monthGrid(list, pays)}
    <dl class="sums"><div><dt>Planned</dt><dd>${cash(sum(planned))}</dd></div><div><dt>Earned</dt><dd>${cash(sum(list.filter(counts)))}</dd></div><div><dt>Already paid</dt><dd>${cash(sum(list.filter(e => e.status === 'Paid')))}</dd></div></dl>`;
    return { ...found(html, list, all), what: 'entries this month' };
  }
};

/* ---------- Calendar ---------- */
const kindOf = e => late(e) ? 'Late' : e.status;
const MARK = { Assigned: '○', Late: '!', Pending: '…', Question: '?', Approved: '✓', Paid: '★', Denied: '✕' };
// Payment days follow the child and date filters. They cover many entries, so they hide when filtering by work.
const calPays = () => F.work || (F.progress && F.progress !== 'Paid') ? [] : S.payments.filter(p => (!F.child || p.personId === F.child) && inDates(p.date));
const chipName = e => S.me.admin ? kid(e.personId) : e.work;
function monthGrid(list, pays) {
  const first = new Date(month + '-01T12:00:00Z'), start = first.getUTCDay(), days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cell = n => {
    if (n < 1 || n > days) return '<td class="off"></td>';
    const d = month + '-' + String(n).padStart(2, '0'), es = list.filter(e => e.date === d), ps = pays.filter(p => p.date === d), some = es.length > 3 ? es.slice(0, 2) : es;
    const say = [day(d, { weekday: 'long', month: 'long', day: 'numeric' }) + (d === S.today ? ', today' : ''), ...es.map(e => `${S.me.admin ? kid(e.personId) + ', ' : ''}${e.work}, ${PROGRESS[kindOf(e)].toLowerCase()}`), ...ps.map(p => `${S.me.admin ? kid(p.personId) + ' was paid ' : 'You were paid '}${money(p.amount)}`)];
    if (!es.length && !ps.length) say.push('nothing logged');
    return `<td class="${d === S.today ? 'today' : ''}"><button data-do="day" data-id="${d}" aria-label="${esc(say.join('. '))}"><span class="num">${n}</span>${ps.length ? '<span class="payday">$</span>' : ''}${some.map(e => `<span class="chip ${kindOf(e)}"><i>${MARK[kindOf(e)]}</i><span>${esc(chipName(e))}</span></span>`).join('')}${es.length > some.length ? `<span class="more">+${es.length - some.length} more</span>` : ''}</button></td>`;
  };
  const rows = []; for (let n = 1 - start; n <= days; n += 7) rows.push(`<tr>${[0, 1, 2, 3, 4, 5, 6].map(i => cell(n + i)).join('')}</tr>`);
  return `<table class="cal"><caption class="sr">${day(month + '-01', { month: 'long', year: 'numeric' })}. Choose a day to see its details.</caption><thead><tr>${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(d => `<th scope="col"><abbr title="${d}">${d.slice(0, 3)}</abbr></th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>
  <ul class="legend" data-safe aria-label="What the colors mean">${Object.keys(MARK).filter(k => k !== 'Denied' || F.progress === 'Denied').map(k => `<li><span class="chip ${k}"><i aria-hidden="true">${MARK[k]}</i>${PROGRESS[k]}</span></li>`).join('')}<li><span class="payday" aria-hidden="true">$</span> Payment day</li></ul>`;
}
const BUTTONS = {
  Assigned: e => `<button class="btn main" data-do="done" data-id="${esc(e.id)}">Mark done</button><button class="btn" data-do="edit" data-id="${esc(e.id)}">Edit</button><button class="btn danger" data-do="unassign" data-id="${esc(e.id)}">Remove</button>`,
  Pending: e => `<button class="btn main act" data-do="ok" data-id="${esc(e.id)}">Approve</button><button class="btn" data-do="ask" data-id="${esc(e.id)}">Ask a question</button><button class="btn danger" data-do="deny" data-id="${esc(e.id)}">Deny</button><button class="link" data-do="edit" data-id="${esc(e.id)}">Edit</button>`,
  Question: e => `<button class="btn main act" data-do="ok" data-id="${esc(e.id)}">Approve</button><button class="btn danger" data-do="deny" data-id="${esc(e.id)}">Deny</button>`,
  Approved: e => `<button class="link act" data-do="reopen" data-id="${esc(e.id)}">Review again</button>`, Paid: () => ''
};
BUTTONS.Denied = BUTTONS.Approved;
function dayItem(e) {
  if (S.me.admin) return reviewItem(e, BUTTONS[e.status](e), true);
  return (e.status === 'Assigned' ? todoList([e]) : ledger([e], null, true)).replace(/^<ul[^>]*>|<\/ul>$/g, '');
}
const payItem = p => `<li data-name="${esc(kid(p.personId) + ', ' + money(p.amount))}"><div class="line"><b><span class="payday" aria-hidden="true">$</span> ${S.me.admin ? esc(kid(p.personId)) + ' was paid' : 'You were paid'}</b><b>${cash(p.amount)}</b></div><p class="small soft">${esc(methodText(p))}</p><div class="row"><button class="btn" data-do="stub" data-id="${esc(p.id)}">${S.me.admin ? 'Pay stub' : 'See details'}</button></div></li>`;
const dayRows = (d, list, pays) => list.filter(e => e.date === d).map(dayItem).join('') + pays.filter(p => p.date === d).map(payItem).join('');
function monthList(list, pays) {
  const days = [...new Set([...list, ...pays].map(x => x.date))].sort();
  if (!days.length) return filtering() ? noMatch : '<p class="empty">Nothing in this month.</p>';
  return days.map(d => `<h3>${day(d, { weekday: 'long', month: 'long', day: 'numeric' })}${d === S.today ? ' (today)' : ''}</h3><ul class="ledger">${dayRows(d, list, pays)}</ul>`).join('');
}
function daySheet(d) {
  const list = S.entries.filter(e => e.date === d && fits(e) && (e.status !== 'Denied' || F.progress === 'Denied')).sort(oldFirst), rows = dayRows(d, list, calPays());
  const add = S.me.admin ? (d >= S.today ? `<button class="btn main" data-do="assign" data-id="${d}">Assign work on this day</button>` : '') : d <= S.today ? `<button class="btn main" data-do="addon" data-id="${d}">Add work for this day</button>` : '';
  open(day(d, { weekday: 'long', month: 'long', day: 'numeric' }), `${filtering() ? '<p class="soft">Showing only what matches your filters.</p>' : ''}${rows ? `<ul class="ledger">${rows}</ul>` : '<p>Nothing on this day.</p>'}<p class="error" role="alert"></p>${add}`);
}
const HELP = {
  signin: ['Signing in', ['Tap <b>Sign in with Google</b> and choose your own account. It works once your parent has added your Google address.', 'If Google says a parent needs to approve, ask yours. That happens with accounts a parent manages.', 'To use a code instead, type your name the way it was set up in the app, then your code. Capital letters in your name don\'t matter.', 'Children use a 6-digit code. If you forgot yours, ask your parent to set a new one.', 'After 5 wrong tries you have to wait 15 minutes, or longer if it keeps happening.', 'You stay signed in on this phone. If you don\'t open the app for 30 days, it asks you to sign in again.']],
  home: ['Home', ['The piggy bank shows money that is approved but not paid to you yet.', '<b>Assigned to you</b> shows work your parent planned. Tap <b>I did it</b> when it\'s done.', '<b>Show one at a time</b> gives you one big chore. <b>Later</b> shows the next one. It doesn\'t skip anything, and the first one comes around again.', 'The letter A with sound waves beside a chore reads just that chore and its steps. Tap it again to stop.', '<b>Steps</b> shows what the work needs. Check off each one as you go. Your checks are saved, so you can stop and come back.', 'You can tap <b>I did it</b> even if some steps aren\'t checked. Your parent sees which ones.', '<b>Please do this again</b> marks a step your parent wants redone.', '<b>Add again for today</b> logs the same work with one tap.', '<b>Saving for</b> tracks something you want to buy. You type in how much you\'ve saved. Payments don\'t change it by themselves.']],
  add: ['Add work', ['Pick what you did and the date, then tap <b>Add work</b>. The pay is worked out for you.', 'The hours are already set. If yours were different, say so in the note.', 'You can\'t add work for a day that hasn\'t happened yet.']],
  get calendar() { return ['Calendar', S.me.admin ? ['Each day shows the child\'s name. The color and symbol show the progress, and the list under the month explains them.', 'Tap a day for details, or to assign work with the date filled in.', '<b>Assign work</b> can cover several children and repeat daily, weekly or every 2 weeks.', 'To move a session, tap its day, then <b>Edit</b>, and change the date. <b>Remove</b> can take away one date or all later ones too.', '<b>Mark done</b> approves the work yourself, with no review step.', '<b>List</b> shows the month as a list. A <b>$</b> marks a day you paid.'] : ['Each day shows your work. The color and symbol show the progress, and the list under the month explains them.', 'Tap a day for details, or to add work for that day.', '<b>List</b> shows the month as a list. A <b>$</b> marks a day you were paid.']]; },
  work: ['My work', ['<b>Waiting for review</b>: your parent hasn\'t looked at it yet. You can still change it.', '<b>Needs your answer</b>: your parent asked a question. Tap <b>Answer</b>.', '<b>Approved</b>: you will be paid for it. <b>Not approved</b>: you won\'t, and the note says why.', '<b>Past due</b>: the day has gone by. Mark it done if you did it. If not, tell your parent.', 'Total earned counts everything except assigned work and work that was not approved.']],
  paid: ['Payments', ['Each payment shows the date, how you were paid and how much.', 'Tap <b>What did you do with it?</b> to say you deposited it or kept it as cash. If you were paid in two ways, such as cash and a check, you can answer for each one.', 'Tap <b>See details</b> for the list of work it paid for.']],
  review: ['Review', ['<b>Approve</b> adds the pay to what you owe and locks in the rate. <b>Approve all</b> does every waiting entry at once.', 'If the work has steps, tap the line about them to see what was checked. Steps that were missed are listed below it.', '<b>Ask a question</b> sends the entry back to your child, with a question or with the steps to do again. It returns here when they answer.', '<b>Deny</b> needs a short reason, which your child sees.', 'Changed your mind? Use <b>Review again</b> any time before you pay.']],
  pay: ['Pay', ['Paying always covers the full approved balance. Work still in review is left out.', 'The app only records the payment. You still hand over the cash or check.', 'If you pay part in cash and part by check, choose <b>More than one way</b> and enter each amount. They have to add up to the full payment. It stays one payment.', '<b>Undo payment</b> puts the work back to approved and unpaid.']],
  reports: ['Reports', ['Pick a child, kind of work, progress or dates. The report changes right away.', '<b>Print or save as PDF</b> opens your phone\'s print screen. Choose Save as PDF there.', 'Totals include approved and paid work only.']],
  setup: ['Set up', ['<b>Children</b>: changing a name also updates it on all of that child\'s rows in the Google Sheet. They sign in with the new name.', 'Add a child\'s <b>Google address</b> to let them sign in with Google. Only people you list can get in.', 'Codes keep working until you untick <b>Can sign in with a code</b>. That signs the child out, and they use Google from then on.', 'Setting a new code, or changing the Google address, signs that child out on every phone.', '<b>Your sign-in</b> has your own Google address. Your passcode stays on until Google has worked once.', '<b>Rates</b> have a start date. Work you already approved keeps its old rate.', '<b>Steps</b>: tap <b>Edit</b> beside a kind of work, then <b>Steps</b>. Type your own, or tap <b>Suggest steps</b> and change what you like. Arrows move a step. The suggestions are built into the app, so nothing is looked up online.', '<b>Paste a list</b> turns a list or a few sentences into steps. Look them over, then save. The app does it on your phone.', 'New steps apply to work that hasn\'t been started. Work already sent in keeps its own.', '<b>Hours each time</b> is what children get for hourly work. Only you can change it.', 'The <b>reminder</b> shows on Review and Pay. Turn on email to get it when the app is closed.']],
  get ideas() { return ['App requests', S.me.admin ? ['New requests from the children show at the top of Review and count in its red number.', 'Tap <b>Answer</b> to mark one Planned, Done or Not now, with a note. The child sees your answer the next time they open the app.', 'The speech bubble at the top is for your own ideas and star rating.'] : ['Tap the speech bubble at the top to share an idea or report something that isn\'t working. You can give the app 1 to 5 stars too.', 'Only you and your parent can see your requests here. A copy without your name helps improve the app.', 'When your parent answers, a yellow box shows on Home.', '<b>More</b>, then <b>App requests</b>, has all of them. You can remove one until it has an answer.']]; },
  vote: Vote.topic('Open <b>More</b>, then <b>Vote on ideas</b>.'),
  privacy: ['Privacy', ['Names, work and payments are kept in your family\'s own private records. Only your parent and you can see yours.', 'If you sign in with Google, the app uses only your email address, to check that you\'re on the list. It can\'t see your mail, files or contacts.', 'This phone keeps your sign-in, your theme and your star rating.', 'Feedback sends your stars, your comment, the app\'s version and a random number for your phone. It never sends your name or email. Leave out names and pay amounts.', 'It can also say which screen and look you were using. You see those words first, and can untick them.', 'A picture of the screen goes only if you tick its box. Names, work, pay and dates in it are covered, and you can see all of it first.', 'Read aloud uses only a voice stored on this device, so the words aren\'t sent anywhere.', Vote.privacy, 'There are no ads or tracking, and the app never connects to a bank.']],
  app: ['Using the app', ['The search box finds work or payments by child, kind of work, date or note.', 'Tap <b>Filter</b> to narrow a list or the calendar. The line below it says how many match. Filters clear when you leave the screen.', 'When there is a new version, a message at the top shows your version, the new one and the main change. Tap <b>Update now</b>, or <b>Later</b> to wait.', '<b>More</b>, then <b>What\'s new</b>, lists every past update.', 'If something looks out of date, tap <b>More</b>, then <b>Refresh</b>.', 'Your phone\'s Back button closes what\'s open, and asks first if you typed something. From another screen it goes to the first one. There, press it twice to leave.', '<b>More</b>, then <b>Colors and text size</b>, has six color themes, including Fantastic, four text sizes and high contrast. For light or dark, choose System to match your phone, Light or Dark. The colors for approved, waiting and paid never change.', 'The letter A with sound waves reads the screen aloud with your phone\'s own voice. It only reads when you tap it.', 'The app needs an internet connection to load or save work.']]
};
const payFor = (w, date = S.today) => { const r = rateFor(w.id, S.me.id, date); return r.unit === 'hour' ? Math.round(r.rate * w.hours) : r.rate; };
const nameOf = e => (S.me.admin ? kid(e.personId) + ', ' : '') + e.work + ', ' + day(e.date);
const tagOf = e => `<p class="tag ${late(e) ? 'Late' : e.status}">${late(e) ? 'Past due' : label(e.status)}</p>`;
// Reads one chore and its steps, with the kit's own voice. It uses only voices on the device, and the button hides when there is none.
let hearing = '';
const hearBtn = e => `<button class="rd hear needs-voice ${hearing === e.id ? 'on' : ''}" type="button" data-do="hear" data-id="${esc(e.id)}">${hearFace(e.id)}</button>`;
const hearFace = id => `${Kit.icon(hearing === id ? 'stop' : 'aloud')}<span class="sr">${hearing === id ? 'Stop reading' : 'Hear this chore'}</span>`;
const sayChore = e => { const l = stepsOf(e), left = l.filter(s => !s.done); return [e.work, e.date === S.today ? 'Today' : day(e.date), late(e) ? 'Past due' : '', amount(e), 'Pays ' + money(e.pay), e.reviewNote && 'Your parent wrote: ' + e.reviewNote, l.length && (left.length ? (left.length < l.length ? 'Steps left: ' : 'Steps: ') + left.map(s => s.text).join('. ') : 'All the steps are done')].filter(Boolean).join('. ') + '.'; };
function hearMarks() { document.querySelectorAll('.hear').forEach(b => { const on = hearing === b.dataset.id; if (on === b.classList.contains('on')) return; b.classList.toggle('on', on); b.innerHTML = hearFace(b.dataset.id); const n = b.closest('[data-name]'); if (n) b.setAttribute('aria-label', b.textContent.trim() + ', ' + n.dataset.name); }); }
APP.hushed = () => { hearing = ''; hearMarks(); };
function hear(e) { if (hearing === e.id) return Kit.hush(); if (Kit.speak(sayChore(e), () => { if (hearing === e.id) APP.hushed(); })) { hearing = e.id; hearMarks(); } }
const todoList = list => `<ul class="ledger">${list.map(e => `<li data-name="${esc(nameOf(e))}"><div class="line"><b>${esc(e.work)}</b><b>${cash(e.pay)}</b></div><p class="small soft">${e.date === S.today ? 'Today' : day(e.date)}, ${amount(e).toLowerCase()}</p>${tagOf(e)}${noteLine(e.reviewNote, 'from-admin')}<div class="row"><button class="btn main" data-do="done" data-id="${esc(e.id)}">I did it</button>${stepsOf(e).length ? `<button class="btn" data-do="steps" data-id="${esc(e.id)}">Steps: ${Steps.brief(stepsOf(e))}</button>` : ''}${hearBtn(e)}</div></li>`).join('')}</ul>`;
const goalList = list => list.length ? `<ul class="ledger">${list.map(g => `<li data-name="${esc(g.name)}"><div class="line"><b>${esc(g.name)}</b><span class="money">${money(g.saved)} of ${money(g.target)}</span></div><progress max="${g.target}" value="${Math.min(g.saved, g.target)}" aria-label="Saved for ${esc(g.name)}"></progress><p class="small">${g.saved >= g.target ? '<b>You did it! You have enough.</b>' : money(g.target - g.saved) + ' to go'}</p><div class="row"><button class="btn" data-do="goal" data-id="${esc(g.id)}">Update</button></div></li>`).join('')}</ul>` : '<p class="empty">Pick something you want to save for and watch the bar fill up.</p>';
const owedTo = id => sum(S.entries.filter(e => e.personId === id && e.status === 'Approved'));

function reminder() {
  const wait = S.entries.filter(e => e.status === 'Pending' || e.status === 'Question').length, owed = sum(S.entries.filter(e => e.status === 'Approved'));
  if (S.reminder.next > S.today || (!wait && !owed)) return '';
  return `<div class="banner"><h2>Time to review and pay</h2><p>${wait} waiting for review, ${money(owed)} ready to pay.</p><div class="row"><button class="btn act" data-do="later">Remind me in ${S.reminder.weeks} ${S.reminder.weeks === 1 ? 'week' : 'weeks'}</button></div></div>`;
}
function ledger(list, run, edit = run) {
  if (!list.length) return '<p class="empty">No work here yet. Tap Add work to log your first one.</p>';
  return `<ul class="ledger">${list.map(e => `<li data-name="${esc(nameOf(e))}"><div class="line"><b>${esc(e.work)}</b><b>${cash(e.pay)}</b></div>
    <div class="line small soft"><span>${day(e.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}, ${amount(e).toLowerCase()}</span>${run ? `<span>Total ${cash(run[e.id])}</span>` : ''}</div>
    ${tagOf(e)}${Steps.show(stepsOf(e))}${noteLine(e.note)}${noteLine(e.reviewNote, 'from-admin')}
    ${edit && (e.status === 'Pending' || e.status === 'Question') ? `<div class="row"><button class="btn ${e.status === 'Question' ? 'main' : ''}" data-do="edit" data-id="${esc(e.id)}">${e.status === 'Question' ? 'Answer' : 'Change'}</button></div>` : ''}</li>`).join('')}</ul>`;
}
const reviewItem = (e, buttons, tag) => `<li data-name="${esc(nameOf(e))}"><div class="line"><h3>${esc(kid(e.personId))}: ${esc(e.work)}</h3><b>${cash(e.pay)}</b></div><p class="small soft">${day(e.date)}, ${amount(e).toLowerCase()}</p>
  ${e.status === 'Pending' && !tag ? '' : tagOf(e)}${Steps.show(stepsOf(e))}${noteLine(e.note)}${e.reviewNote ? `<p class="note small from-admin">You wrote: ${esc(e.reviewNote)}</p>` : ''}<div class="row">${buttons}</div></li>`;

/* ---------- Forms ---------- */
const hoursText = h => h + (h === 1 ? ' hour' : ' hours');
// The set hours for hourly work, or what the admin changed this entry to.
function hoursOf(w, e) { return rateFor(w.id, e?.personId || S.me.id, S.today)?.unit === 'hour' ? (e?.workId === w.id && e.hours) || w.hours : 0; }
function entryForm(e, forKid) {
  const planned = e?.status === 'Assigned', fixed = e?.assignedFor && !S.me.admin;
  const works = S.work.filter(w => fixed ? w.id === e.workId : w.active || (e && w.id === e.workId));
  return `<form id="entry" data-id="${esc(e?.id || newId('E'))}" data-edit="${e ? 1 : ''}">
  ${forKid ? `<div><label for="f-p">Child</label><select id="f-p" name="personId">${S.people.filter(p => p.active).map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>` : ''}
  <fieldset><legend>What did you do?</legend><div class="choices">${works.map(w => `<label><input type="radio" name="workId" value="${esc(w.id)}" required ${e?.workId === w.id ? 'checked' : ''}>${esc(w.name)}${hoursOf(w, e) ? `<span class="hint">${hoursText(hoursOf(w, e))}</span>` : ''}</label>`).join('')}</div></fieldset>
  <div id="f-steps" hidden></div>
  <div><label for="f-d">Date</label><input id="f-d" type="date" name="date" ${planned ? '' : `max="${S.today}"`} value="${e?.date || addDate || S.today}" required></div>
  ${S.me.admin ? `<div id="f-hours" ${e && e.unit === 'hour' ? '' : 'hidden'}><label for="f-h">Hours <span class="hint">Half an hour is 0.5</span></label><input id="f-h" type="number" inputmode="decimal" name="hours" min="0.25" max="24" step="0.25" value="${e?.hours ?? 1}"></div>` : ''}
  <div><label for="f-n">${e?.status === 'Question' && !S.me.admin ? 'Your answer' + (stepsOf(e).some(s => s.again) ? ' <span class="hint">You can leave this blank</span>' : '') : 'Note <span class="hint">You can leave this blank</span>'}</label><textarea id="f-n" name="note" maxlength="300">${esc((planned ? e.reviewNote : e?.note) || '')}</textarea></div>
  <p class="pays" aria-live="polite">Pick the work to see the pay.</p><p class="error" role="alert"></p>
  <button class="btn main big" type="submit">${e ? (e.status === 'Question' && !S.me.admin ? 'Send answer' : 'Save changes') : 'Add work'}</button>
  ${e && !planned ? `<button class="btn danger" type="button" data-do="withdraw" data-id="${esc(e.id)}">${fixed ? 'I haven\'t done it yet' : 'Remove this entry'}</button>` : ''}</form>`;
}
function price(form) {
  const f = new FormData(form), out = form.querySelector('.pays'), hrs = form.querySelector('#f-hours');
  const editing = form.dataset.edit && by(S.entries, form.dataset.id), who = f.get('personId') || editing?.personId || S.me.id;
  const sb = form.querySelector('#f-steps'), wid = f.get('workId');
  if (sb && !S.me.admin && wid && sb.dataset.work !== wid) { sb.dataset.work = wid; sb.innerHTML = Steps.boxes(editing?.workId === wid ? stepsOf(editing) : Steps.fresh(workSteps(wid))); sb.hidden = !sb.innerHTML; }
  if (!f.get('workId') || !f.get('date')) return;
  const r = rateFor(f.get('workId'), who, f.get('date'));
  const w = by(S.work, f.get('workId'));
  let h = editing?.workId === w.id && editing.hours || w.hours;
  if (hrs) {
    const box = form.querySelector('#f-h');
    if ((form.dataset.work ||= editing?.workId || '') !== w.id) { form.dataset.work = w.id; box.value = h; }
    hrs.hidden = !r || r.unit !== 'hour'; box.disabled = hrs.hidden; h = Number(box.value);
  }
  if (!r) { out.textContent = 'This work has no pay rate for that date yet.'; return; }
  const pay = r.unit === 'hour' ? Math.round(r.rate * h) : r.rate;
  out.textContent = `Pays ${money(pay)} (${r.unit === 'hour' ? hoursText(h) + ' at ' : ''}${rateText(r)})`;
}
function open(titleText, html, onSubmit) {
  sheet.innerHTML = `<div class="headbar"><h2 id="own-title" tabindex="-1">${esc(titleText)}</h2>${Kit.talkBtn()}</div>${html}<button class="btn" type="button" data-do="close">Close</button>`;
  submit = onSubmit || null; nameButtons(sheet);
  if (sheet.open) $('#own-title').focus(); else sheet.showModal();
  sheet.scrollTop = 0;
  const f = sheet.querySelector('#entry'); if (f) price(f);
}
const errorOf = form => form.querySelector('.error');
const reviewSend = (e, status, note, done, at) => change('review', { id: e.id, updated: e.updated, status, note }, done, at);
function noteSheet(e, status) {
  const deny = status === 'Denied', list = deny ? [] : stepsOf(e);
  open(deny ? 'Deny this entry' : list.length ? 'Send back' : 'Ask a question', `<p>${esc(kid(e.personId))}: ${esc(e.work)}, ${day(e.date)}, ${money(e.pay)}</p><form>${Steps.pick(list)}<div><label for="q">${deny ? 'Why?' : 'What do you want to know?'}<span class="hint">${list.length ? 'You can skip this if you picked a step' : 'They will see this'}</span></label><textarea id="q" name="note" maxlength="300" ${list.length ? '' : 'required'}></textarea></div>
  <p class="error" role="alert"></p><button class="btn ${deny ? 'danger' : 'main'}" type="submit">${deny ? 'Deny' : list.length ? 'Send back' : 'Send question'}</button></form>`,
  form => {
    const f = new FormData(form), again = f.getAll('again'), note = f.get('note').trim() || (again.length ? Steps.AGAIN_NOTE : '');
    if (!note) { errorOf(form).textContent = list.length ? 'Pick a step or write a question.' : 'Write a short note first.'; return; }
    return change('review', { id: e.id, updated: e.updated, status, note, again }, deny ? 'Denied.' : list.length ? 'Sent back.' : 'Question sent.', errorOf(form));
  });
}
function stepSheet(e) {
  open(e.work, `<p class="soft">${e.date === S.today ? 'Today' : longDay(e.date)}</p>${noteLine(e.reviewNote, 'from-admin')}<form data-checks="${esc(e.id)}">${Steps.boxes(stepsOf(e))}</form><p class="small soft">Your checks are saved as you go.</p><button class="btn main big" type="button" data-do="done" data-id="${esc(e.id)}">I did it</button>`);
}
// One big chore. Later only shows the next one: nothing is saved, and the order stays. After I did it, the next one comes by itself.
function oneSheet(id) {
  const list = todo(); Kit.hush();
  if (!list.length) return open('All done for now', '<p>You finished everything assigned to you. Your parent checks it next.</p>');
  const at = Math.max(0, list.findIndex(e => e.id === id)), e = list[at], next = list[(at + 1) % list.length], list_ = stepsOf(e);
  open('One chore at a time', `<div class="one" data-name="${esc(nameOf(e))}"><p class="small soft">${at + 1} of ${list.length}</p><div class="one-top"><h3 tabindex="-1">${esc(e.work)}</h3>${hearBtn(e)}</div><p>${e.date === S.today ? 'Today' : longDay(e.date)}, ${amount(e).toLowerCase()}, ${money(e.pay)}</p>${late(e) ? tagOf(e) : ''}${noteLine(e.reviewNote, 'from-admin')}
  ${list_.length ? `<form data-checks="${esc(e.id)}">${Steps.boxes(list_)}</form>` : ''}<button class="btn main big" type="button" data-do="onedid" data-id="${esc(e.id)}">I did it</button>${next !== e ? `<button class="btn big" type="button" data-do="one" data-id="${esc(next.id)}">Later</button>` : ''}</div>`);
  sheet.querySelector('h3').focus();
}
function oneDid(e) { const list = todo(), next = list[list.findIndex(x => x.id === e.id) + 1]; doneSheet(e, () => oneSheet(next?.id)); }
function doneSheet(e, then) {
  const list = S.me.admin ? [] : stepsOf(e);
  open(S.me.admin ? 'Mark this done' : 'I did it', `<p>${S.me.admin ? esc(kid(e.personId)) + ': ' : ''}${esc(e.work)}, ${amount(e).toLowerCase()}, ${money(e.pay)}</p><form ${list.length ? `data-checks="${esc(e.id)}"` : ''}>${Steps.boxes(list)}<div><label for="dd">Date it was done</label><input id="dd" type="date" name="date" max="${S.today}" value="${e.date < S.today ? e.date : S.today}" required></div>
  <div><label for="dnn">Note <span class="hint">You can leave this blank</span></label><textarea id="dnn" name="note" maxlength="300"></textarea></div><p class="error" role="alert"></p><button class="btn main big" type="submit">${S.me.admin ? 'Mark done and approve' : 'Send for review'}</button></form>`,
  async form => {
    clearTimeout(checkTimer); const f = new FormData(form), kept = checks[e.id];
    const ok = await change('markDone', { id: e.id, updated: e.updated, date: f.get('date'), note: f.get('note'), ...(list.length ? { ticked: f.getAll('tick') } : {}) }, S.me.admin ? 'Done and approved.' : 'Sent for review.', errorOf(form), then);
    if (ok) { delete checks[e.id]; keepChecks(); draw(true); } else if (kept) checkTimer = setTimeout(sendChecks, 1200);
  });
}
const STEP = { once: 0, day: 1, week: 7, twoweeks: 14 };
function assignSheet(on) {
  const id = newId('S'), kids = S.people.filter(p => p.active);
  if (!kids.length) return toast('Add a child under Set up first.');
  open('Assign work', `<form id="assign"><fieldset><legend>Who is it for?</legend><div class="choices">${kids.map(p => `<label><input type="checkbox" name="kid" value="${esc(p.id)}" ${kids.length === 1 ? 'checked' : ''}>${esc(p.name)}</label>`).join('')}</div></fieldset>
  <fieldset><legend>What work?</legend><div class="choices">${S.work.filter(w => w.active).map(w => `<label><input type="radio" name="workId" value="${esc(w.id)}" required>${esc(w.name)}</label>`).join('')}</div></fieldset>
  <div id="as-hours" hidden><label for="ah">Hours</label><input id="ah" type="number" inputmode="decimal" name="hours" min="0.25" max="24" step="0.25" value="1"></div>
  <div><label for="ad">Date</label><input id="ad" type="date" name="date" min="${S.today}" value="${on || S.today}" required></div>
  <div class="two"><div><label for="ae">Repeats</label><select id="ae" name="every"><option value="once">Just once</option><option value="day">Every day</option><option value="week">Every week</option><option value="twoweeks">Every 2 weeks</option></select></div>
  <div id="as-times" hidden><label for="at">How many times</label><input id="at" type="number" inputmode="numeric" name="times" min="1" max="60" value="4"></div></div>
  <div><label for="an">Note for them <span class="hint">You can leave this blank</span></label><textarea id="an" name="note" maxlength="300"></textarea></div>
  <p class="pays" aria-live="polite"></p><p class="error" role="alert"></p><button class="btn main big" type="submit">Assign work</button></form>`,
  form => { const f = new FormData(form), kidIds = f.getAll('kid');
    if (!kidIds.length) { errorOf(form).textContent = 'Choose at least one child.'; return; }
    if (f.get('date')) month = f.get('date').slice(0, 7);
    return change('assign', { ...Object.fromEntries(f), id, personIds: kidIds }, 'Work assigned.', errorOf(form)); });
  assignPreview(sheet.querySelector('#assign'));
}
function assignPreview(form) {
  const f = new FormData(form), w = by(S.work, f.get('workId')), step = STEP[f.get('every')], date = f.get('date');
  if (w && form.dataset.work !== w.id) { form.dataset.work = w.id; form.querySelector('#ah').value = w.hours; }
  const hourly = w && date && [f.getAll('kid')[0] || ''].some(k => rateFor(w.id, k, date)?.unit === 'hour');
  form.querySelector('#as-hours').hidden = !hourly; form.querySelector('#as-times').hidden = !step;
  const n = step ? Math.max(1, Math.min(60, Number(f.get('times')) || 1)) : 1;
  if (!date) return;
  const end = new Date(date + 'T12:00:00Z'); end.setUTCDate(end.getUTCDate() + step * (n - 1));
  form.querySelector('.pays').textContent = n === 1 ? `Once, on ${longDay(date)}` : `${n} times, from ${day(date)} to ${longDay(end.toISOString().slice(0, 10))}`;
}
function goalSheet(g) {
  const id = g?.id || newId('G');
  open(g ? 'Update your goal' : 'Add a savings goal', `<form><div><label for="gn">What are you saving for?</label><input id="gn" name="name" maxlength="60" value="${esc(g?.name)}" required></div>
  <div class="two"><div><label for="gt">What it costs</label><input id="gt" name="target" type="number" inputmode="decimal" min="0.01" max="100000" step="0.01" value="${g ? (g.target / 100).toFixed(2) : ''}" required></div><div><label for="gs">Saved so far</label><input id="gs" name="saved" type="number" inputmode="decimal" min="0" max="100000" step="0.01" value="${((g?.saved || 0) / 100).toFixed(2)}" required></div></div>
  <p class="error" role="alert"></p><button class="btn main big" type="submit">Save goal</button>${g ? `<button class="btn danger" type="button" data-do="dropgoal" data-id="${esc(g.id)}">Remove this goal</button>` : ''}</form>`,
  form => { const f = Object.fromEntries(new FormData(form)); return change('saveGoal', { id, name: f.name, target: Math.round(f.target * 100), saved: Math.round(f.saved * 100) }, 'Goal saved.', errorOf(form)); });
}
const againIds = {};
function addAgain(w) {
  const key = w.id + S.today, go = (at, ticked) => change('addEntry', { id: againIds[key] ||= newId('E'), workId: w.id, date: S.today, note: '', ticked }, () => { delete againIds[key]; return `Added ${w.name} for today, ${money(payFor(w))}.`; }, at);
  const same = S.entries.find(e => e.workId === w.id && e.date === S.today && e.status !== 'Denied');
  if (same?.status === 'Assigned') return doneSheet(same);
  if (w.steps?.length) return open(`${w.name}, today`, `<form>${same ? `<p>You already logged ${esc(w.name)} for today. This adds it again.</p>` : ''}${Steps.boxes(Steps.fresh(w.steps))}<p class="error" role="alert"></p><button class="btn main big" type="submit">I did it</button></form>`, form => go(errorOf(form), Steps.ticked(form)));
  if (same) return open(`Add ${w.name} again?`, `<form><p>You already logged ${esc(w.name)} for today.</p><p class="error" role="alert"></p><button class="btn main" type="submit">Yes, I did it twice</button></form>`, form => go(errorOf(form)));
  return go();
}
function paySheet(id) {
  const due = S.entries.filter(e => e.personId === id && e.status === 'Approved').sort(oldFirst), total = sum(due), payId = newId('Y');
  open(`Pay ${kid(id)} ${money(total)}`, `<form><fieldset><legend>How are you paying?</legend><div class="choices">${WAYS.map((m, i) => `<label><input type="radio" name="method" value="${m}" ${i ? '' : 'checked'}>${m}</label>`).join('')}${(S.version || 0) >= 9 ? '<label><input type="radio" name="method" value="Split">More than one way</label>' : ''}</div></fieldset>
  <fieldset id="split" data-total="${total}" hidden disabled><legend>How much of each?</legend><div class="ways">${WAYS.map(m => `<div><label for="s-${m}">${m}</label><input id="s-${m}" name="part${m}" type="number" inputmode="decimal" min="0" max="100000" step="0.01"></div>`).join('')}</div><p class="pays" aria-live="polite">${money(total)} left to enter</p></fieldset>
  <div id="checkno" hidden><label for="c">Check number <span class="hint">You can leave this blank</span></label><input id="c" name="check" inputmode="numeric" maxlength="20"></div>
  <div><label for="pd">Date paid</label><input id="pd" type="date" name="date" max="${S.today}" value="${S.today}" required></div>
  <div class="scroll">${entryTable(due)}</div><p class="error" role="alert"></p><button class="btn main big" type="submit">Record ${money(total)} paid</button></form>`,
  form => {
    const f = Object.fromEntries(new FormData(form)), body = { method: f.method, check: f.check, date: f.date, id: payId, personId: id, amount: total };
    if (f.method === 'Split') {
      const parts = splitOf(form), used = WAYS.filter(m => parts[m]), all = WAYS.reduce((t, m) => t + parts[m], 0);
      if (used.length < 2) { errorOf(form).textContent = 'Enter at least two amounts, or choose just one way to pay.'; return; }
      if (all !== total) { errorOf(form).textContent = `These add up to ${money(all)}. They need to add up to ${money(total)}.`; return; }
      body.parts = parts;
    }
    return change('pay', body, 'Payment recorded.', errorOf(form));
  });
}
const splitOf = form => Object.fromEntries(WAYS.map(m => [m, Math.round((Number(form.elements['part' + m].value) || 0) * 100)]));
// Shows only the boxes that fit how it's being paid, and how much is left to enter
function payWays(form) {
  const box = form.querySelector('#split'), way = form.elements.method.value, split = way === 'Split', left = +box.dataset.total - (split ? Object.values(splitOf(form)).reduce((a, b) => a + b, 0) : 0);
  errorOf(form).textContent = ''; box.hidden = box.disabled = !split; box.querySelector('.pays').textContent = !left ? 'That adds up.' : left > 0 ? `${money(left)} left to enter` : `${money(-left)} too much`;
  $('#checkno').hidden = !(way === 'Check' || (split && splitOf(form).Check));
}
const DID = ['Deposited it', 'Kept it as cash', 'Something else'];
function didSheet(p) {
  if (p.parts) {
    const used = WAYS.filter(m => p.parts[m]);
    return open('What did you do with it?', `<form>${used.map((m, i) => `<fieldset><legend>${m}, ${money(p.parts[m])}</legend><div class="choices">${DID.map(d => `<label><input type="radio" name="did${m}" value="${d}" required ${(p.did || '').includes(`${m}: ${d}`) ? 'checked' : ''}>${d}</label>`).join('')}</div></fieldset>`).join('')}
    <div><label for="dn">Note <span class="hint">You can leave this blank</span></label><textarea id="dn" name="note" maxlength="300">${esc(p.note)}</textarea></div><p class="error" role="alert"></p><button class="btn main big" type="submit">Save note</button></form>`,
    form => { const f = new FormData(form); return change('paymentNote', { id: p.id, note: f.get('note'), dids: Object.fromEntries(used.map(m => [m, f.get('did' + m)])) }, 'Note saved.', errorOf(form)); });
  }
  open('What did you do with it?', `<form><fieldset><legend>${money(p.amount)} on ${longDay(p.date)}</legend><div class="choices">${['Deposited it', 'Kept it as cash', 'Something else'].map(d => `<label><input type="radio" name="did" value="${d}" required ${p.did === d ? 'checked' : ''}>${d}</label>`).join('')}</div></fieldset>
  <div><label for="dn">Note <span class="hint">You can leave this blank</span></label><textarea id="dn" name="note" maxlength="300">${esc(p.note)}</textarea></div><p class="error" role="alert"></p><button class="btn main big" type="submit">Save note</button></form>`,
  form => change('paymentNote', { id: p.id, ...Object.fromEntries(new FormData(form)) }, 'Note saved.', errorOf(form)));
}
function meSheet() {
  open('Your sign-in', `<form><div><label for="me-e">Your Google address</label><input id="me-e" name="email" type="email" maxlength="120" autocomplete="email" autocapitalize="none" value="${esc(S.me.email)}"></div>
  <label class="check"><input type="checkbox" name="codes" ${S.me.codes === false ? '' : 'checked'} ${S.me.google ? '' : 'disabled'}><span>My passcode works too</span></label><p class="small soft">${S.me.google ? 'If you turn your passcode off, only Google gets you in. You can set a new passcode from the Chore Pay menu in the Google Sheet.' : 'Your passcode stays on until you\'ve signed in with Google once.'}</p>
  <p class="error" role="alert"></p><button class="btn main" type="submit">Save</button></form>`,
  form => { const f = new FormData(form); return change('saveMe', { email: f.get('email'), codes: !S.me.google || f.has('codes') }, 'Saved.', errorOf(form)); });
}
function personSheet(p) {
  open(p ? 'Edit ' + p.name : 'Add a child', `<form><div><label for="pn">Name <span class="hint">They use this name with a code</span></label><input id="pn" name="name" maxlength="40" value="${esc(p?.name)}" required></div>
  <div><label for="pe">Google address <span class="hint">Lets them sign in with Google. Leave blank to use only a code</span></label><input id="pe" name="email" type="email" maxlength="120" autocomplete="off" autocapitalize="none" value="${esc(p?.email)}"></div>
  <label class="check"><input type="checkbox" name="codes" ${p?.codes === false ? '' : 'checked'}><span>Can sign in with a code</span></label>
  <div><label for="pc">${p?.hasCode ? 'New 6-digit code' : '6-digit code'} <span class="hint">${p?.hasCode ? 'Leave blank to keep the current one' : 'Needed only if they can sign in with a code'}</span></label><input id="pc" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off"></div>
  ${p ? `<label class="check"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}><span>Can use the app</span></label>` : ''}<p class="error" role="alert"></p><button class="btn main" type="submit">${p ? 'Save changes' : 'Add child'}</button></form>`,
  form => { const f = new FormData(form); return change('savePerson', { id: p?.id, name: f.get('name'), code: f.get('code'), email: f.get('email'), codes: f.has('codes'), active: !p || f.has('active') }, 'Saved.', errorOf(form)); });
}
const rateFields = () => `<fieldset><legend>Paid</legend><div class="choices"><label><input type="radio" name="unit" value="hour" checked>Per hour</label><label><input type="radio" name="unit" value="flat">Flat amount</label></div></fieldset>
  <div class="two"><div><label for="ra">Rate in dollars</label><input id="ra" name="rate" type="number" inputmode="decimal" min="0.01" max="1000" step="0.01" value="10.00" required></div><div><label for="rf">Starts on</label><input id="rf" name="from" type="date" value="${S.today}" required></div></div>`;
const hoursField = h => `<label for="wh">Hours each time <span class="hint">Used when paid per hour. Children can't change it.</span></label><input id="wh" name="hours" type="number" inputmode="decimal" min="0.25" max="24" step="0.25" value="${h}" required>`;
function workSheet(w) {
  const rates = w ? S.rates.filter(r => r.workId === w.id).sort((a, b) => a.from < b.from ? 1 : -1) : [];
  open(w ? 'Edit ' + w.name : 'Add a kind of work', `<form id="wf"><div><label for="wn">Name</label><input id="wn" name="name" maxlength="40" value="${esc(w?.name)}" required></div>
  ${canStep() ? Steps.editor(w?.steps || []) : ''}
  ${w ? `<label class="check"><input type="checkbox" name="active" ${w.active ? 'checked' : ''}><span>Children can choose this</span></label>${rates.some(r => r.unit === 'hour') ? `<div>${hoursField(w.hours)}</div>` : ''}` : rateFields() + `<div id="new-hours">${hoursField(1)}</div>`}<p class="error" role="alert"></p><button class="btn main" type="submit">${w ? 'Save changes' : 'Add work'}</button></form>
  ${w ? `<h2>Rates</h2><ul class="ledger">${rates.map(r => `<li data-name="${esc(rateText(r) + ' from ' + longDay(r.from))}"><div class="line"><span><b>${rateText(r)}</b><br><span class="small soft">${r.personId ? esc(kid(r.personId)) + ' only, from ' : 'Everyone, from '}${longDay(r.from)}</span></span><button class="link act" data-do="rmrate" data-id="${esc(r.id)}">Remove</button></div></li>`).join('')}</ul>
  <h2>Set a new rate</h2><p class="small soft">It applies to work done on or after the start date. Work you already approved keeps its old rate.</p><form id="rf2">${rateFields()}<div><label for="rp">For</label><select id="rp" name="personId"><option value="">Everyone</option>${S.people.map(p => `<option value="${esc(p.id)}">${esc(p.name)} only</option>`).join('')}</select></div><p class="error" role="alert"></p><button class="btn main" type="submit">Set new rate</button></form>` : ''}`,
  form => {
    const f = Object.fromEntries(new FormData(form)), rate = Math.round(Number(f.rate) * 100);
    if (form.id === 'rf2') return change('addRate', { ...f, workId: w.id, rate }, 'New rate saved.', errorOf(form));
    return change('saveWork', w ? { id: w.id, name: f.name, active: !!f.active, hours: f.hours, steps: Steps.read(form).join('\n') } : { ...f, step: undefined, steps: Steps.read(form).join('\n'), rate }, 'Saved.', errorOf(form));
  });
  Steps.tidy(sheet);
}
const confirmSheet = (t, text, button, go) => open(t, `<form><p>${text}</p><p class="error" role="alert"></p><button class="btn danger" type="submit">${button}</button></form>`, form => go(errorOf(form)));

/* ---------- Pay stubs and reports ---------- */
const entryTable = (list, who, year) => `<table><thead><tr>${who ? '<th scope="col">Child</th>' : ''}<th scope="col">Date</th><th scope="col">Work</th>${who ? '' : '<th scope="col">Time</th>'}<th scope="col" class="money">Pay</th></tr></thead><tbody>${list.map(e => `<tr>${who ? `<td>${esc(kid(e.personId))}</td>` : ''}<td>${day(e.date, who && !year ? { month: 'numeric', day: 'numeric' } : { month: 'numeric', day: 'numeric', year: 'numeric' })}</td><td>${esc(e.work)}</td>${who ? '' : `<td>${e.unit === 'hour' ? e.hours + ' hr' : 'Flat'}</td>`}<td class="money">${money(e.pay)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">Total</td><td class="money">${money(sum(list))}</td></tr></tfoot></table>`;
function stub(p) {
  const list = S.entries.filter(e => e.paymentId === p.id).sort(oldFirst);
  return `<p><b>${esc(kid(p.personId))}</b><br>Paid ${longDay(p.date)} by ${esc(methodText(p).toLowerCase())}<br>Amount: <b>${money(p.amount)}</b></p>${p.did ? `<p>${esc(p.did)}</p>` : ''}<div class="scroll">${entryTable(list)}</div>`;
}
const inRange = r => ({
  work: S.entries.filter(e => (!r.child || e.personId === r.child) && (!r.work || e.workId === r.work) && (r.progress ? e.status === r.progress : e.status === 'Approved' || e.status === 'Paid') && e.date >= r.from && e.date <= r.to).sort(oldFirst),
  pays: S.payments.filter(p => (!r.child || p.personId === r.child) && p.date >= r.from && p.date <= r.to).sort(oldFirst)
});
const groupTable = (head, list, of) => `<table><thead><tr><th scope="col">${head}</th><th scope="col">Entries</th><th scope="col" class="money">Pay</th></tr></thead><tbody>${[...new Set(list.map(of))].map(k => { const l = list.filter(e => of(e) === k); return `<tr><td>${esc(k)}</td><td>${l.length}</td><td class="money">${money(sum(l))}</td></tr>`; }).join('')}</tbody></table>`;
function reportBody(r) {
  const { work, pays } = inRange(r), part = r.work || r.progress, all = !r.child, owed = S.entries.filter(e => e.status === 'Approved' && (all || e.personId === r.child) && (!r.work || e.workId === r.work));
  return `<dl class="sums"><div><dt>Earned in these dates</dt><dd>${cash(sum(work))}</dd></div>${part ? `<div><dt>Entries</dt><dd>${work.length}</dd></div>` : `<div><dt>Paid in these dates</dt><dd>${cash(sum(pays, 'amount'))}</dd></div>`}<div><dt>Owed today</dt><dd>${cash(sum(owed))}</dd></div></dl>
  ${work.length ? `${all ? `<h2 class="row">By child</h2>${groupTable('Child', work, e => kid(e.personId))}` : ''}<h2 class="row">By kind of work</h2>${groupTable('Work', work, e => e.work)}
  <h2 class="row">Approved work</h2><div class="scroll">${entryTable(work, all, true)}</div>` : '<p class="empty row">No approved work matches these filters.</p>'}
  ${part ? '<p class="row soft small">Payments cover many entries, so they are left out when you filter by work or progress.</p>' : `<h2 class="row">Payments</h2><div class="scroll"><table><thead><tr>${all ? '<th scope="col">Child</th>' : ''}<th scope="col">Date</th><th scope="col">How</th><th scope="col">What they did</th><th scope="col" class="money">Amount</th></tr></thead><tbody>${pays.map(p => `<tr>${all ? `<td>${esc(kid(p.personId))}</td>` : ''}<td>${day(p.date, { month: 'numeric', day: 'numeric', year: 'numeric' })}</td><td>${esc(methodText(p))}</td><td>${esc([p.did, p.note].filter(Boolean).join(': '))}</td><td class="money">${money(p.amount)}</td></tr>`).join('')}</tbody></table></div>`}`;
}
function printOut(t, html) { $('#print').innerHTML = `<h1>${esc(t)}</h1>${html}<p class="small">Chore Pay, printed ${longDay(S.today)}</p>`; print(); }
function csv() {
  const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const { work } = inRange(report);
  const rows = [['Date', 'Name', 'Work', 'Hours', 'Rate', 'Pay', 'Status', 'Date paid', 'Method', 'Note'], ...work.map(e => { const p = by(S.payments, e.paymentId); return [e.date, kid(e.personId), e.work, e.hours ?? '', (e.rate / 100).toFixed(2), (e.pay / 100).toFixed(2), e.status, p?.date, p && methodText(p), e.note]; })];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = `chore-pay-${report.from}-to-${report.to}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- Cha-ching ---------- */
let audio;
function chaChing(coins) {
  if (store.get(QUIET)) return;
  try {
    audio = audio || new AudioContext(); audio.resume();
    const t0 = audio.currentTime + .03, out = audio.createGain(); out.gain.value = .5; out.connect(audio.destination);
    const bell = (t, f, len, vol) => [1, 2.01, 2.76, 5.4].forEach((m, i) => {
      const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / (i * 1.6 + 1), t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len / (i * .5 + 1));
      o.connect(g).connect(out); o.start(t); o.stop(t + len);
    });
    const noise = (t, len, f, vol) => {
      const b = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
      const s = audio.createBufferSource(), q = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = vol; s.connect(q).connect(g).connect(out); s.start(t);
    };
    noise(t0, .07, 2600, 1.1); noise(t0 + .09, .12, 1500, 1);            // cha
    bell(t0 + .2, 2093, 1.3, .32); bell(t0 + .27, 2637, 1.5, .32);         // ching
    for (let i = 0; i < coins; i++) bell(t0 + .55 + i * .17, 3000 + (i * 397) % 1100, .22, .1); // coins landing
  } catch { /* no sound on this phone */ }
}
function celebrateNew() {
  if (!S || S.me.admin || party.open || sheet.open) return;
  const fresh = S.payments.filter(p => !p.seen); if (fresh.length) celebrate(fresh, true);
}
function celebrate(list, isNew) {
  const total = sum(list, 'amount');
  party.innerHTML = `${Kit.talkBtn('rd corner')}<h2 id="party-title" tabindex="-1">${isNew ? 'You got paid!' : 'Your payment'}</h2><div class="stage">${pig('')}</div><p id="party-text" role="status">Tap to drop it in your piggy bank.</p>
  <button class="btn main big" data-do="drop">Open my payment</button><button class="btn" data-do="quiet" aria-pressed="${!store.get(QUIET)}">${soundText()}</button>`;
  party.dataset.total = total; party._list = list; party._new = isNew;
  markFixed(party); if (!party.open) party.showModal();
}
function dropCoins() {
  const stage = party.querySelector('.stage'), n = Math.max(6, Math.min(16, Math.round(party.dataset.total / 500)));
  const old = [...party.querySelectorAll('.btn')]; old.forEach(b => { b.disabled = true; b.classList.add('gone'); }); $('#party-text').textContent = 'Cha-ching!';
  for (let i = 0; i < n; i++) { const c = document.createElement('span'); c.className = 'coin'; c.textContent = '$'; c.setAttribute('aria-hidden', 'true'); c.style.animationDelay = i * .17 + 's'; stage.append(c); }
  stage.classList.add('shake'); chaChing(n); navigator.vibrate?.([40, 60, 40]);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => {
    if (!party.isConnected || !party._list) return;
    stage.classList.remove('shake'); stage.innerHTML = pig(money(+party.dataset.total));
    $('#party-text').textContent = `${money(+party.dataset.total)} is yours. Nice work, ${S?.me.name || ''}.`;
    old.forEach(b => b.remove());
    party.insertAdjacentHTML('beforeend', `${party._new ? '<button class="btn main big" data-do="party-did">Say what I did with it</button>' : ''}<button class="btn" data-do="party-close">Done</button>`);
    party.querySelector('.btn').focus();
  }, calm ? 300 : n * 170 + 650);
  if (party._new) { const ids = party._list.map(p => p.id); party._list.forEach(p => { p.seen = true; }); send('seen', { ids }).then(d => { S = d; }).catch(() => {}); }
}

/* ---------- Quick walkthrough and setup wizard ---------- */
const TOUR = {
  child: [
    ['See what you\'ve earned', '<p>Chore Pay keeps track of your work so you always know how much you\'ve made.</p><ul class="tips"><li>Your pay is worked out for you.</li><li>You can see what\'s approved and what\'s been paid.</li><li>You can save up for something you want.</li></ul>'],
    ['Add your work', '<p>Tap <b>Add work</b>, pick what you did and the date. If your parent planned work for you, tap <b>I did it</b> on Home when it\'s done. <b>Show one at a time</b> gives you one big chore.</p><p>Some work has <b>Steps</b>. Check off each one as you go.</p>'],
    ['Your parent checks it', '<p>Each entry has a color and a word that tell you where it is. If you see <b>Needs your answer</b>, open <b>My work</b> and tap <b>Answer</b>.</p>'],
    ['Get paid', '<p>Approved money waits in your piggy bank. When you\'re paid, open your payment and watch the coins drop in. <b>Payments</b> keeps the list.</p><p>Have an idea for the app? Tap the speech bubble at the top.</p>']
  ],
  admin: [
    ['No more adding up chore pay', '<p>Your children log their work, and you approve it and pay in one step.</p><ul class="tips"><li>Pay is worked out from the rates you set.</li><li>Everyone sees the same record, so there\'s nothing to argue about.</li><li>Children only see their own work and pay.</li></ul>'],
    ['Review', '<p>New work waits on <b>Review</b>. Approve it, ask a question, or deny it with a reason. You can see which steps were done. Ideas your children send about the app show up here too.</p>'],
    ['Plan ahead', '<p>On <b>Calendar</b>, tap <b>Assign work</b> to give someone a job for today or later. It can repeat.</p><p>Under <b>Set up</b>, each kind of work can have steps for them to check off.</p>'],
    ['Pay', '<p><b>Pay</b> shows what you owe each child. Hand over the money, then record it here. You can split it between cash and a check. They get a piggy bank surprise next time they open the app.</p>'],
    ['Look back', '<p><b>Reports</b> shows any dates, child or kind of work. Print it, save it as a PDF, or download a spreadsheet.</p>']
  ]
};
const tourKey = () => 'chorepay.tour.' + S.me.id;
let setupAt = 0;
function wizard(head, note, at, of, html, buttons) {
  sheet.innerHTML = `<div class="headbar"><h2 id="own-title" tabindex="-1">${head}</h2>${Kit.talkBtn()}</div><div class="steps"><p class="soft small"><b>${note}</b></p><progress max="${of}" value="${at}" aria-hidden="true"></progress></div>${html}<div class="row wizard-row">${buttons}</div>`;
  submit = null; nameButtons(sheet);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0; $('#own-title').focus();
}
const wbtn = (name, text, id = '', main) => `<button class="btn ${main ? 'main' : ''}" type="button" data-do="${name}" data-id="${id}">${text}</button>`;
// The kit shows it, one step at a time. However it closes, it counts as seen. The last step offers setup while something is missing.
function tourCard(i) {
  const mine = tourKey(), todo = setupLeft().length, list = TOUR[S.me.admin ? 'admin' : 'child'];
  Kit.walk('Show me around', list.map(([head, html], n) => ({ head, html: html + (todo && n === list.length - 1 ? '<button class="btn main" type="button" data-k="finishsetup">Set up the app</button>' : '') })), { at: i, words: 'own', then: () => { if (S) store.set(mine, '1'); } });
}
// Opens once for each person on each phone. A new payment always comes first.
function welcome() {
  if (!S || party.open || sheet.open || Kit.sheet.open) return;
  if (!store.get(tourKey())) tourCard(0);
}
sheet.addEventListener('close', () => { if (hearing) Kit.hush(); if (S && !busy && Object.keys(checks).length) { draw(true); sendChecks(); } });
party.addEventListener('close', () => setTimeout(welcome, 0));

const workReady = () => S.work.filter(w => w.active && S.rates.some(r => r.workId === w.id));
const setupLeft = () => !S.me.admin ? [] : [workReady().length ? '' : 'add a kind of work', S.people.some(p => p.active && canIn(p)) ? '' : 'add a child'].filter(Boolean);
const setupCard = () => !setupLeft().length || store.get('chorepay.setup') ? '' : `<div class="banner"><h2>Finish setting up</h2><p>Still to do: ${setupLeft().join(' and ')}.</p><div class="row">${wbtn('setup', 'Continue setup', '', true)}${wbtn('hidesetup', 'Hide this')}</div></div>`;
const fold = (text, html, shown) => shown ? html : `<details class="fold"><summary>${text}</summary>${html}</details>`;
const SETUP = [
  { t: 'Work and rates', done: () => workReady().length > 0, html: () => `<p>Add each kind of work you pay for, with its rate.</p>${workReady().length ? `<h3>Added</h3><ul class="tips">${workReady().map(w => { const r = rateFor(w.id, '', S.today); return `<li>${esc(w.name)}${r ? ', ' + rateText(r) : ''}</li>`; }).join('')}</ul>` : ''}
    ${fold('Add another kind of work', `<form id="wf" data-setup="work"><div><label for="wn">Name</label><input id="wn" name="name" maxlength="40" required></div>${rateFields()}<div id="new-hours">${hoursField(1)}</div><p class="error" role="alert"></p><button class="btn main" type="submit">Add work</button></form>`, !workReady().length)}` },
  { t: 'Your children', done: () => S.people.some(p => p.active && canIn(p)), html: () => { const on = S.people.filter(p => p.active); return `<p>Each child signs in with their name and a 6-digit code. Avoid birthdays.</p>${on.length ? `<h3>Added</h3><ul class="tips">${on.map(p => `<li>${esc(p.name)}${p.hasCode ? '' : ' (needs a code: tap Edit under Set up)'}</li>`).join('')}</ul>` : ''}
    ${fold('Add another child', `<form data-setup="child"><div><label for="pn">Name <span class="hint">They use this name with a code</span></label><input id="pn" name="name" maxlength="40" autocomplete="off" required></div><div><label for="pc">6-digit code</label><input id="pc" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" title="6 numbers" required></div><p class="error" role="alert"></p><button class="btn main" type="submit">Add child</button></form>`, !on.length)}
    ${on.length ? `<h3>On their phone</h3><p>Send them the link below, then tell them their code in person.</p>${wbtn('invite', 'Copy the link')}` : ''}`; } },
  { t: 'Pay reminder', done: () => true, html: () => `<p>The app can remind you when it's time to review and pay.</p><form data-setup="reminder"><div class="two"><div><label for="sw">Every how many weeks</label><input id="sw" name="weeks" type="number" inputmode="numeric" min="1" max="26" value="${S.reminder.weeks}" required></div><div><label for="sn">Next reminder</label><input id="sn" name="next" type="date" value="${esc(S.reminder.next)}" required></div></div>
    <label class="check"><input type="checkbox" name="email" ${S.reminder.email ? 'checked' : ''}><span>Also email me when it's due</span></label><p class="error" role="alert"></p><button class="btn main" type="submit">Save reminder</button></form>` }
];
function setupStep(i, said) {
  const n = SETUP.length; setupAt = i;
  if (i >= n) {
    const todo = setupLeft();
    wizard(todo.length ? 'Good start' : 'You\'re ready', 'Setup', n, n, `<p>${todo.length ? 'You can ' + todo.join(' and ') + ' any time under Set up.' : 'Your children can sign in and add work. It will wait for you on Review.'}</p>`, wbtn('setup', 'Back', n - 1) + wbtn('leave', 'Done', '', true));
  } else {
    const s = SETUP[i], next = s.done();
    wizard(s.t, `Step ${i + 1} of ${n}`, i + 1, n, s.html(), (i ? wbtn('setup', 'Back', i - 1) : '') + wbtn('leave', 'Finish later') + wbtn('setup', next ? 'Next' : 'Skip', i + 1, next && i < n - 1));
  }
  if (said) sheet.querySelector('.wizard-row').insertAdjacentHTML('beforebegin', `<p class="pays" role="status">${esc(said)}</p>`);
}
async function setupSave(form) {
  const f = Object.fromEntries(new FormData(form)), at = errorOf(form), kind = form.dataset.setup, i = setupAt;
  const [action, body, said, to] = kind === 'work' ? ['saveWork', { ...f, rate: Math.round(Number(f.rate) * 100) }, f.name + ' was added.', i]
    : kind === 'child' ? ['savePerson', { name: f.name, code: f.code, active: true }, f.name + ' was added.', i] : ['saveReminder', { weeks: f.weeks, next: f.next, email: !!f.email }, 'Reminder saved.', i + 1];
  if (await change(action, body, '', at)) setupStep(to, said);
}
const leave = () => { sheet.close(); draw(true); app.querySelector('h1')?.focus({ preventScroll: true }); };

/* ---------- Taps ---------- */
const go = t => { tab = t; showAll = false; F = {}; filterOpen = false; addDate = ''; draw(); scrollTo(0, 0); app.querySelector('h1')?.focus(); };
const DO = {
  tab: b => b.dataset.tab === 'more' ? moreSheet() : go(b.dataset.tab), refresh: () => refresh(), retry: () => refresh(), all: () => { showAll = true; showResults(); }, close: () => sheet.close(),
  signout: () => confirmSheet('Sign out?', 'You will need your name and code to get back in.', 'Sign out', () => signOut()),
  help: helpSheet, more: moreSheet, later: () => change('reminderDone', {}, () => 'Next reminder: ' + longDay(S.reminder.next) + '.'),
  tour: b => tourCard(+b.dataset.id || 0), setup: b => { setupStep(b.dataset.id === '' ? Math.max(0, SETUP.findIndex(x => !x.done())) : +b.dataset.id); }, leave,
  hidesetup: () => { store.set('chorepay.setup', '1'); draw(true); app.querySelector('h1').focus(); },
  invite: async b => { let p = sheet.querySelector('.copied'); if (!p) { p = document.createElement('p'); p.className = 'copied'; p.setAttribute('role', 'status'); b.after(p); }
    const link = location.origin + location.pathname; try { await navigator.clipboard.writeText('Chore Pay: ' + link); p.textContent = 'Copied. Paste it into a message.'; } catch { p.textContent = 'Copying is blocked here. The link is ' + link; } },
  assign: b => assignSheet(b.dataset.id), day: b => daySheet(b.dataset.id), addon: b => { sheet.close(); go('add'); addDate = b.dataset.id; draw(); app.querySelector('h1').focus(); },
  view: b => { asList = b.dataset.id === 'list'; draw(true); },
  month: b => { const n = +b.dataset.id, d = new Date((n ? month : S.today.slice(0, 7)) + '-01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); month = d.toISOString().slice(0, 7); showResults(); (app.querySelector(`[data-do=month][data-id="${n}"]`) || app.querySelector('[data-do=month]')).focus(); },
  clear: () => { if (tab === 'reports') { report = null; draw(true); } else { F = {}; draw(true); } app.querySelector('#x-q, .filters summary, #x-child')?.focus(); },
  steps: b => stepSheet(by(S.entries, b.dataset.id)), done: b => doneSheet(by(S.entries, b.dataset.id)), one: b => oneSheet(b.dataset.id), onedid: b => oneDid(by(S.entries, b.dataset.id)), hear: b => hear(by(S.entries, b.dataset.id)), again: b => addAgain(by(S.work, b.dataset.id)), goal: b => goalSheet(by(S.goals, b.dataset.id)),
  ideas: showIdeas, answer: b => answerSheet(by(S.feedback, b.dataset.id)),
  dropidea: b => { const f = by(S.feedback, b.dataset.id); confirmSheet('Remove this request?', esc(f.text), 'Remove request', at => change('removeFeedback', { id: f.id }, 'Request removed.', at)); },
  dropgoal: b => { const g = by(S.goals, b.dataset.id); sheet.close(); confirmSheet('Remove this goal?', esc(g.name), 'Remove goal', at => change('removeGoal', { id: g.id }, 'Goal removed.', at)); },
  allok: () => { const list = S.entries.filter(e => e.status === 'Pending' && fits(e)).sort(oldFirst); open(`Approve all ${list.length}?`, `<form><div class="scroll">${entryTable(list, true)}</div><p class="error" role="alert"></p><button class="btn main big" type="submit">Approve ${money(sum(list))}</button></form>`, form => change('approveAll', { items: list.map(e => ({ id: e.id, updated: e.updated })) }, `Approved ${list.length} entries.`, errorOf(form))); },
  unassign: b => { const e = by(S.entries, b.dataset.id), more = S.entries.filter(x => e.seriesId && x.seriesId === e.seriesId && x.personId === e.personId && x.status === 'Assigned' && x.date > e.date).length;
    open('Remove assigned work', `<p>${esc(nameOf(e))}</p><form>${more ? `<fieldset><legend>Which ones?</legend><div class="choices"><label><input type="radio" name="later" value="" checked>Only this one</label><label><input type="radio" name="later" value="1">This and ${more} later</label></div></fieldset>` : ''}<p class="error" role="alert"></p><button class="btn danger" type="submit">Remove</button></form>`, form => change('removeAssigned', { id: e.id, updated: e.updated, later: !!new FormData(form).get('later') }, 'Removed.', errorOf(form))); },
  edit: b => { const e = by(S.entries, b.dataset.id); open(e.status === 'Question' && !S.me.admin ? 'Answer the question' : 'Change this entry', `${e.status === 'Assigned' ? '' : noteLine(e.reviewNote, 'from-admin')}${entryForm(e)}`); },
  addfor: () => S.people.some(p => p.active) ? open('Add work for a child', '<p class="soft">This is approved right away.</p>' + entryForm(null, true)) : toast('Add a child under Set up first.'),
  withdraw: b => { const e = by(S.entries, b.dataset.id); sheet.close(); const back = e.assignedFor && !S.me.admin; confirmSheet(back ? 'Not done yet?' : 'Remove this entry?', `${back ? 'This goes back to your assigned work.<br>' : ''}${esc(e.work)}, ${longDay(e.date)}, ${money(e.pay)}`, back ? 'Move it back' : 'Remove entry', at => change('withdrawEntry', { id: e.id, updated: e.updated }, back ? 'Moved back to assigned.' : 'Entry removed.', at)); },
  ok: b => reviewSend(by(S.entries, b.dataset.id), 'Approved', '', 'Approved.'), reopen: b => reviewSend(by(S.entries, b.dataset.id), 'Pending', '', 'Moved back to review.'),
  ask: b => noteSheet(by(S.entries, b.dataset.id), 'Question'), deny: b => noteSheet(by(S.entries, b.dataset.id), 'Denied'),
  pay: b => paySheet(b.dataset.id), did: b => didSheet(by(S.payments, b.dataset.id)),
  stub: b => { const p = by(S.payments, b.dataset.id); open('Pay stub', stub(p) + `<button class="btn main" data-do="print-stub" data-id="${esc(p.id)}">Print or save as PDF</button>`); },
  'print-stub': b => { const p = by(S.payments, b.dataset.id); sheet.close(); printOut('Pay stub', stub(p)); },
  'print-report': () => printOut(`Chore pay report for ${report.child ? kid(report.child) : 'all children'}`, `<p>${longDay(report.from)} to ${longDay(report.to)}${report.work ? '. ' + esc(by(S.work, report.work).name) + ' only' : ''}${report.progress ? '. ' + PROGRESS[report.progress] : ''}</p>${reportBody(report)}`), csv,
  undo: b => { const p = by(S.payments, b.dataset.id); confirmSheet('Undo this payment?', `${money(p.amount)} to ${esc(kid(p.personId))} on ${longDay(p.date)}. The work goes back to approved and unpaid.`, 'Undo payment', at => change('undoPayment', { id: p.id }, 'Payment undone.', at)); },
  mysignin: meSheet, person: b => personSheet(by(S.people, b.dataset.id)), work: b => workSheet(by(S.work, b.dataset.id)), rmrate: b => change('removeRate', { id: b.dataset.id }, 'Rate removed.', sheet.querySelector('.error')),
  replay: b => celebrate([by(S.payments, b.dataset.id)], false), drop: dropCoins,
  quiet: b => { const off = !store.get(QUIET); store.set(QUIET, off ? '1' : null); if (b.closest('header')) { draw(true); toast(soundText() + '.'); } else { b.textContent = soundText(); b.setAttribute('aria-pressed', !off); } },
  'party-close': () => { party.close(); draw(); }, 'party-did': () => { const p = by(S.payments, party._list[0].id); party.close(); go('paid'); didSheet(p); }
};
document.addEventListener('click', ev => { const b = ev.target.closest('[data-do]'); if (b && app.contains(b)) lastTap = tapOf(b); if (b && !b.disabled) DO[b.dataset.do]?.(b); });
document.addEventListener('input', ev => {
  const form = ev.target.form; if (!form || form.closest('#ksheet, #kfeed')) return;
  if (form.dataset.checks && ev.target.name === 'tick') checkOff(form.dataset.checks, Steps.ticked(form));
  if (form.id === 'entry') price(form);
  if (form.id === 'assign') assignPreview(form);
  if (sheet.contains(form) && form.querySelector('#split') && /^(method|part)/.test(ev.target.name)) payWays(form);
  if (form.id === 'wf' && ev.target.name === 'unit') { const box = $('#new-hours'); box.hidden = ev.target.value !== 'hour'; $('#wh').disabled = box.hidden; }
  if (form.id === 'filters') { F = Object.fromEntries(new FormData(form)); showAll = false; if (tab === 'calendar' && ev.target.name === 'from' && F.from) month = F.from.slice(0, 7); showResults(); }
  if (form.id === 'report') { const f = Object.fromEntries(new FormData(form)); if (f.from && f.to) { report = f; $('#report-out').innerHTML = reportBody(f); } }
});
document.addEventListener('toggle', ev => { if (ev.target.classList?.contains('filters') && ev.target.isConnected) filterOpen = ev.target.open; }, true);
document.addEventListener('submit', async ev => {
  if (ev.target.closest('#ksheet, #kfeed')) return; ev.preventDefault(); const form = ev.target, f = Object.fromEntries(new FormData(form)), at = errorOf(form);
  if (form.id === 'report' || form.id === 'filters' || busy) return;
  if (form.dataset.setup) { setupSave(form); return; }
  if (form.id === 'signin') {
    signInWith('signIn', f, at);
  } else if (form.id === 'remind') change('saveReminder', { weeks: f.weeks, next: f.next, email: !!f.email }, 'Reminder saved.', at);
  else if (form.id === 'entry') {
    const old = form.dataset.edit && by(S.entries, form.dataset.id);
    if (!old && !form.dataset.sure) {
      const who = f.personId || S.me.id;
      const same = S.entries.find(e => e.personId === who && e.workId === f.workId && e.date === f.date && e.status !== 'Denied');
      if (same) { form.dataset.sure = 1; at.textContent = same.status === 'Assigned' ? 'This work is assigned for that date. Mark that one done instead. To add it as extra work, tap Add work again.' : 'This work is already logged for that date. If you did it twice, tap Add work again.'; return; }
    }
    const done = old ? 'Saved.' : () => { const e = by(S.entries, form.dataset.id); return S.me.admin ? 'Work added.' : `Added ${money(e.pay)}. Total earned: ${money(sum(S.entries.filter(counts)))}.`; };
    if (await change(old ? 'editEntry' : 'addEntry', { ...f, tick: undefined, ticked: S.me.admin ? undefined : Steps.ticked(form), id: form.dataset.id, updated: old?.updated }, done, at) && !old && !S.me.admin) go('work');
  } else if (submit) submit(form);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && Date.now() - loadedAt > 20000) { if (Date.now() - loadedAt > 600000) { F = {}; filterOpen = false; } refresh(true); } });

/* ---------- More, Help and what the shared parts in kit.js need to know ---------- */
function moreSheet() {
  const line = (pic, text, act, now) => Kit.row(pic, text, act, now), n = S.feedback.filter(f => S.me.admin ? f.status === 'New' : !f.seen).length, todo = Kit.openTasks().length;
  Kit.open('More', `<div class="menu">${S.me.admin ? line('gear', 'Set up', 'gosetup', 'Children, rates, reminder') : line('star', 'Payments', 'gopaid', money(sum(S.payments, 'amount')) + ' so far')}
  ${line('talk', 'App requests', 'goideas', n ? n + ' new' : '')}${S.me.admin ? line('news', 'For you to do', 'tasks', todo ? todo + ' waiting' : 'Nothing') : ''}${line('look', 'Colors and text size', 'look', Kit.lookName())}${line('walk', 'Walkthrough', 'gotour')}${Kit.installed() ? '' : line('phone', 'Put it on your phone', 'install')}${line('news', 'What’s new', 'news', VERSION)}${Vote.mark(line('talk', 'Vote on ideas', 'vote'))}${line('apps', 'More of our apps', 'apps')}${line('info', 'About this app', 'credits')}${line('refresh', 'Refresh', 'gorefresh')}${line('out', 'Sign out', 'goout')}</div>`); markFixed($('#ksheet'));
}
const then = f => () => { Kit.close(); f(); };
Object.assign(Kit.ACTIONS, { gosetup: then(() => go('setup')), gopaid: then(() => go('paid')), goideas: then(showIdeas), gotour: then(() => tourCard(0)), gowizard: then(() => setupStep(0)), finishsetup: then(() => setupStep(Math.max(0, SETUP.findIndex(x => !x.done())))), gorefresh: then(() => refresh()), goout: then(() => DO.signout()) });
function helpSheet() {
  const pages = !S ? ['signin'] : S.me.admin ? ['review', 'calendar', 'pay', 'reports', 'setup', 'ideas'] : ['home', 'add', 'calendar', 'work', 'paid', 'ideas'], here = pages.includes(tab) && S ? tab : pages[0];
  const list = [here, ...pages.filter(p => p !== here), ...(S ? ['vote'] : []), 'app', 'privacy'].map((p, i) => [HELP[p][0] + (i || !S ? '' : ' (this screen)'), HELP[p][1]]);
  Kit.help(list, S ? `<div class="duo"><button class="btn main" type="button" data-k="gotour">Show me around</button>${S.me.admin ? '<button class="btn" type="button" data-k="gowizard">Run setup</button>' : ''}</div>` : ''); Kit.allSafe();
}
APP.careful = () => S && !S.me.admin ? 'Your parent sees your comment too, with your name, and can answer it. Leave out pay amounts.' : 'Leave out names and pay amounts.';
// A child's comment also goes to the parent, who can answer it in the app.
APP.also = async ({ id, kind, comment }) => { if (!S || S.me.admin) return; S = await send('sendFeedback', { id: 'B-' + id, kind: kind === 'Problem' ? 'Problem' : 'Idea', text: (kind === 'Question' || kind === 'Comment' ? kind + ': ' : '') + comment }); loadedAt = Date.now(); draw(true); };
APP.max = 480;
// Which screen and look, shown on the form first. Never a name, a kind of work or an amount: a pop-up named after one is only "Details".
APP.context = () => {
  const l = document.documentElement.dataset, name = id => { const t = $(id)?.textContent.trim(); return FIXED.has(t) ? t : 'Details'; }, over = $('#ksheet').open ? ', ' + name('#sheet-title') : sheet.open ? ', ' + (FIXED.has($('#own-title')?.textContent) || !sheet.querySelector('.wizard-row') ? name('#own-title') : 'Setup') : party.open ? ', Payment surprise' : '';
  const screen = S ? `${S.me.admin ? 'Parent' : 'Child'}: ${EXTRA[tab] || (S.me.admin ? ADMIN_TABS : KID_TABS).find(t => t[0] === tab)[1]}` : token ? 'Opening' : 'Signing in';
  return `Screen: ${screen}${over}. Theme: ${Kit.lookName()}, ${Kit.MODES[l.mode]}. Text: ${Kit.TEXTS[l.text]}.${l.contrast === 'high' ? ' High contrast.' : ''}`;
};
APP.redraw = () => { if (S) draw(true); }; APP.resized = navRoom;
// Things only the admin can do in Google. This one goes away by itself once it's done.
APP.checks = () => S && (S.version || 0) < SCRIPT ? [{ id: 'script', title: 'Finish the update in Google', url: 'https://script.google.com/home', open: 'Open Apps Script', steps: ['Open the ChorePaySetup project.', 'Paste in the new code and save.', 'Choose Deploy, Manage deployments, Edit, then New version.', 'Come back here and tap Refresh, under More.'] }] : [];

/* ---------- Start ---------- */
Back.start({ back: goBack, depth }); Kit.startUpdates(store.get(LAST)); store.set(LAST, null); store.set('chorepay.told', null);
if (token && /^https?:/.test(URL_)) refresh(true); else drawSignIn();
})();
