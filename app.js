'use strict';
(() => {
const URL_ = window.CHORE_PAY_URL || '';
const KEY = 'chorepay.token', QUIET = 'chorepay.quiet';
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage blocked */ } }
};
const $ = s => document.querySelector(s);
const app = $('#app'), sheet = $('#sheet'), party = $('#party');
let token = store.get(KEY), S = null, tab = 'home', busy = false, showAll = false, report = null, submit = null, loadedAt = 0;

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
const LABEL = { Pending: 'Waiting for review', Question: 'Needs your answer', Approved: 'Approved', Denied: 'Not approved', Paid: 'Paid' };
const label = s => s === 'Question' && S.me.admin ? 'Waiting for their answer' : LABEL[s];
const amount = e => e.unit === 'hour' ? `${e.hours} hr at ${money(e.rate)}` : 'Flat amount';
const rateText = r => money(r.rate) + (r.unit === 'hour' ? ' per hour' : ' flat');
const methodText = p => p.method + (p.check ? ' #' + p.check : '');
const oldFirst = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
const newFirst = list => list.slice().sort(oldFirst).reverse();
function toast(t) { const el = $('#toast'); el.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => { el.textContent = ''; }, 4500); }

function rateFor(workId, personId, date) {
  let best = null;
  for (const r of S.rates) {
    if (r.workId !== workId || r.from > date || (r.personId && r.personId !== personId)) continue;
    if (!best || (!!r.personId === !!best.personId ? r.from > best.from : !!r.personId)) best = r;
  }
  return best;
}

/* ---------- Talking to the family Google Sheet ---------- */
async function send(action, body = {}) {
  let r;
  try {
    r = await fetch(URL_, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, action, token }) });
    r = await r.json();
  } catch { throw new Error('Can\'t reach the family sheet. Check your connection and try again.'); }
  if (!r.ok) { if (r.signOut) { signOut(); } throw new Error(r.error); }
  return r.data;
}
function setBusy(on) { busy = on; document.body.classList.toggle('busy', on); document.querySelectorAll('button[type=submit], .act').forEach(b => { b.disabled = on; }); }
// Runs one change, then redraws. Returns true if it worked.
async function change(action, body, done, errorAt) {
  if (busy) return false;
  setBusy(true);
  if (errorAt) errorAt.textContent = '';
  try {
    S = await send(action, body); loadedAt = Date.now();
    if (sheet.open) sheet.close();
    draw(); if (done) toast(typeof done === 'function' ? done() : done);
    return true;
  } catch (e) {
    if (errorAt && errorAt.isConnected) errorAt.textContent = e.message; else toast(e.message);
    return false;
  } finally { setBusy(false); }
}
async function refresh(quiet) {
  if (busy || !token) return;
  try { S = await send('load'); loadedAt = Date.now(); if (!sheet.open && !party.open) { draw(true); celebrateNew(); } if (!quiet) toast('Up to date.'); }
  catch (e) { if (!S && token) app.innerHTML = `<div class="signin">${pig('')}<h1>Can't open right now</h1><p class="error" role="alert">${esc(e.message)}</p><div class="row"><button class="btn main" data-do="retry">Try again</button></div></div>`; else toast(e.message); }
}
function signOut() { token = null; S = null; store.set(KEY, null); if (sheet.open) sheet.close(); if (party.open) party.close(); drawSignIn(); }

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
  if (!/^https?:/.test(URL_)) { app.innerHTML = `<div class="signin">${pig('')}<h1>Almost ready</h1><p>Put your Google web app address in <b>config.js</b>. The README shows where to find it.</p></div>`; return; }
  app.innerHTML = `<main class="signin">${pig('')}<h1>Chore Pay</h1>
  <form id="signin"><div><label for="si-name">Name</label><input id="si-name" name="name" autocomplete="username" autocapitalize="words" required></div>
  <div><label for="si-code">Code</label><input id="si-code" name="code" type="password" autocomplete="current-password" required></div>
  <p class="error" role="alert"></p><button class="btn main big" type="submit">Sign in</button></form></main>`;
}

/* ---------- Drawing screens ---------- */
const KID_TABS = [['home', 'Home'], ['add', 'Add work'], ['work', 'My work'], ['paid', 'Payments']];
const ADMIN_TABS = [['review', 'Review'], ['pay', 'Pay'], ['reports', 'Reports'], ['setup', 'Set up']];
function draw(keep) {
  const tabs = S.me.admin ? ADMIN_TABS : KID_TABS;
  if (!tabs.some(t => t[0] === tab)) tab = tabs[0][0];
  // A quiet refresh must not wipe a form that is being filled in.
  if (keep && tab === 'add' && $('#entry')) return;
  const waiting = S.entries.filter(e => e.status === (S.me.admin ? 'Pending' : 'Question')).length;
  const badge = { review: waiting, work: waiting };
  const y = scrollY;
  app.innerHTML = `<header class="top"><span class="who">${esc(S.me.name)}</span><span><button data-do="refresh">Refresh</button> <button data-do="signout">Sign out</button></span></header>
  <main>${SCREENS[tab]()}</main>
  <nav class="tabs" aria-label="Main">${tabs.map(([id, name]) => `<button data-do="tab" data-tab="${id}" ${tab === id ? 'aria-current="page"' : ''}>${name}${!S.me.admin && id !== 'work' || !badge[id] ? '' : ` <span class="count">${badge[id]}<span class="sr"> to look at</span></span>`}</button>`).join('')}</nav>`;
  if (keep) scrollTo(0, y);
}
const title = t => `<h1 tabindex="-1">${t}</h1>`;
const noteLine = (t, cls = '') => t ? `<p class="note small ${cls}">${esc(t)}</p>` : '';

const SCREENS = {
  home() {
    const owed = sum(S.entries.filter(e => e.status === 'Approved'));
    const waiting = sum(S.entries.filter(e => e.status === 'Pending' || e.status === 'Question'));
    const asks = S.entries.filter(e => e.status === 'Question');
    return `${title('Hi, ' + esc(S.me.name))}
    <div class="bank">${pig(money(owed))}<p class="owed">Approved and ready to be paid</p></div>
    ${asks.length ? `<div class="banner"><h2>${asks.length === 1 ? 'One entry needs' : asks.length + ' entries need'} your answer</h2><div class="row"><button class="btn" data-do="tab" data-tab="work">See my work</button></div></div>` : ''}
    <button class="btn main big" data-do="tab" data-tab="add">Add work</button>
    <dl class="sums"><div><dt>Waiting for review</dt><dd>${cash(waiting)}</dd></div><div><dt>Paid so far</dt><dd>${cash(sum(S.payments, 'amount'))}</dd></div></dl>
    <h2>Latest work</h2>${ledger(newFirst(S.entries).slice(0, 4))}`;
  },
  add() { return `${title('Add work')}${entryForm(null)}`; },
  work() {
    let total = 0; const run = {};
    S.entries.slice().sort(oldFirst).forEach(e => { if (e.status !== 'Denied') total += e.pay; run[e.id] = total; });
    const list = newFirst(S.entries), asks = list.filter(e => e.status === 'Question');
    const rest = list.filter(e => e.status !== 'Question'), some = showAll ? rest : rest.slice(0, 20);
    return `${title('My work')}<dl class="sums"><div><dt>Total earned</dt><dd>${cash(total)}</dd><span class="small soft">Counts work waiting for review</span></div><div><dt>Entries</dt><dd>${list.length}</dd></div></dl>
    ${asks.length ? `<h2>Needs your answer</h2>${ledger(asks, run)}<h2>Everything else</h2>` : ''}${ledger(some, run)}
    ${rest.length > some.length ? `<button class="btn" data-do="all">Show all ${rest.length} entries</button>` : ''}`;
  },
  paid() {
    const list = newFirst(S.payments);
    return `${title('My payments')}<dl class="sums"><div><dt>Paid so far</dt><dd>${cash(sum(list, 'amount'))}</dd></div><div><dt>Payments</dt><dd>${list.length}</dd></div></dl>
    ${list.length ? `<ul class="ledger">${list.map(p => `<li><div class="line"><b>${longDay(p.date)}</b><b>${cash(p.amount)}</b></div>
      <p class="soft small">${esc(methodText(p))}</p>${p.did ? `<p class="note"><b>${esc(p.did)}</b></p>` : ''}${noteLine(p.note)}
      <div class="row"><button class="btn" data-do="did" data-id="${esc(p.id)}">${p.did || p.note ? 'Change my note' : 'What did you do with it?'}</button><button class="btn" data-do="stub" data-id="${esc(p.id)}">See details</button><button class="link" data-do="replay" data-id="${esc(p.id)}">Play the piggy bank</button></div></li>`).join('')}</ul>` : '<p class="empty">No payments yet. When you get paid, it shows up here.</p>'}`;
  },
  review() {
    const wait = S.entries.filter(e => e.status === 'Pending').sort(oldFirst), asked = newFirst(S.entries.filter(e => e.status === 'Question'));
    const recent = newFirst(S.entries.filter(e => e.status === 'Approved' || e.status === 'Denied')).slice(0, 20);
    return `${title('Review work')}${reminder()}
    ${wait.length ? `<ul class="ledger">${wait.map(e => reviewItem(e, `<button class="btn main act" data-do="ok" data-id="${esc(e.id)}">Approve</button><button class="btn" data-do="ask" data-id="${esc(e.id)}">Ask a question</button><button class="btn danger" data-do="deny" data-id="${esc(e.id)}">Deny</button><button class="link" data-do="edit" data-id="${esc(e.id)}">Edit</button>`)).join('')}</ul>` : '<p class="empty">Nothing is waiting for review.</p>'}
    <button class="btn" data-do="addfor">Add work for a child</button>
    ${asked.length ? `<h2>Waiting for their answer</h2><ul class="ledger">${asked.map(e => reviewItem(e, `<button class="btn main act" data-do="ok" data-id="${esc(e.id)}">Approve</button><button class="btn danger" data-do="deny" data-id="${esc(e.id)}">Deny</button>`)).join('')}</ul>` : ''}
    ${recent.length ? `<h2>Reviewed, not paid</h2><ul class="ledger">${recent.map(e => reviewItem(e, `<button class="link act" data-do="reopen" data-id="${esc(e.id)}">Review again</button>`)).join('')}</ul>` : ''}`;
  },
  pay() {
    const list = newFirst(S.payments);
    return `${title('Pay')}${reminder()}
    ${S.people.length ? `<ul class="ledger">${S.people.filter(p => p.active || owedTo(p.id)).map(p => {
      const owed = owedTo(p.id), wait = S.entries.filter(e => e.personId === p.id && (e.status === 'Pending' || e.status === 'Question'));
      return `<li><div class="line"><h2>${esc(p.name)}</h2><h2>${cash(owed)}</h2></div>${wait.length ? `<p class="small soft">${wait.length} more waiting for review (${money(sum(wait))}), not included</p>` : ''}
      <div class="row">${owed ? `<button class="btn main" data-do="pay" data-id="${esc(p.id)}">Pay ${money(owed)}</button>` : '<span class="soft">Nothing owed</span>'}</div></li>`; }).join('')}</ul>` : '<p class="empty">Add your children under Set up first.</p>'}
    <h2>Payments made</h2>
    ${list.length ? `<ul class="ledger">${list.map(p => `<li><div class="line"><b>${esc(kid(p.personId))}</b><b>${cash(p.amount)}</b></div><p class="soft small">${longDay(p.date)}, ${esc(methodText(p))}</p>
      ${p.did ? `<p class="note"><b>${esc(p.did)}</b></p>` : ''}${noteLine(p.note)}<div class="row"><button class="btn" data-do="stub" data-id="${esc(p.id)}">Pay stub</button><button class="link" data-do="undo" data-id="${esc(p.id)}">Undo payment</button></div></li>`).join('')}</ul>` : '<p class="empty">No payments recorded yet.</p>'}`;
  },
  reports() {
    const y = S.today.slice(0, 4), r = report || (report = { personId: S.people[0]?.id || '', from: y + '-01-01', to: S.today });
    if (!S.people.length) return `${title('Reports')}<p class="empty">Add your children under Set up first.</p>`;
    return `${title('Reports')}<form id="report"><div><label for="r-p">Child</label><select id="r-p" name="personId">${S.people.map(p => `<option value="${esc(p.id)}" ${p.id === r.personId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div class="two"><div><label for="r-f">From</label><input id="r-f" type="date" name="from" value="${r.from}" required></div><div><label for="r-t">To</label><input id="r-t" type="date" name="to" value="${r.to}" required></div></div></form>
    <div id="report-out">${reportBody(r)}</div><div class="row"><button class="btn main" data-do="print-report">Print or save as PDF</button><button class="btn" data-do="csv">Download spreadsheet (CSV)</button></div>`;
  },
  setup() {
    const now = w => rateFor(w.id, '', S.today);
    return `${title('Set up')}
    <h2>Children</h2>${S.people.length ? `<ul class="ledger">${S.people.map(p => `<li><div class="line"><span><b>${esc(p.name)}</b><br><span class="small soft">${!p.active ? 'Turned off' : p.hasCode ? 'Can sign in' : 'Needs a code before they can sign in'}</span></span><button class="btn" data-do="person" data-id="${esc(p.id)}">Edit<span class="sr"> ${esc(p.name)}</span></button></div></li>`).join('')}</ul>` : '<p class="empty">No children added yet.</p>'}
    <button class="btn main" data-do="person">Add a child</button>
    <h2>Work and rates</h2><ul class="ledger">${S.work.map(w => `<li><div class="line"><span><b>${esc(w.name)}</b><br><span class="small soft">${!w.active ? 'Turned off' : now(w) ? rateText(now(w)) + (now(w).unit === 'hour' ? ', ' + hoursText(w.hours) + ' each time' : '') : 'No rate yet today'}</span></span><button class="btn" data-do="work" data-id="${esc(w.id)}">Edit</button></div></li>`).join('')}</ul>
    <button class="btn main" data-do="work">Add a kind of work</button>
    <h2>Reminder to review and pay</h2><form id="remind"><div class="two"><div><label for="w">Every how many weeks</label><input id="w" name="weeks" type="number" inputmode="numeric" min="1" max="26" value="${S.reminder.weeks}" required></div>
    <div><label for="n">Next reminder</label><input id="n" name="next" type="date" value="${esc(S.reminder.next)}" required></div></div>
    <label class="check"><input type="checkbox" name="email" ${S.reminder.email ? 'checked' : ''}><span>Also email me when it's due</span></label><p class="error" role="alert"></p><button class="btn main" type="submit">Save reminder</button></form>`;
  }
};
const owedTo = id => sum(S.entries.filter(e => e.personId === id && e.status === 'Approved'));

function reminder() {
  const wait = S.entries.filter(e => e.status === 'Pending' || e.status === 'Question').length, owed = sum(S.entries.filter(e => e.status === 'Approved'));
  if (S.reminder.next > S.today || (!wait && !owed)) return '';
  return `<div class="banner"><h2>Time to review and pay</h2><p>${wait} waiting for review, ${money(owed)} ready to pay.</p><div class="row"><button class="btn act" data-do="later">Remind me in ${S.reminder.weeks} ${S.reminder.weeks === 1 ? 'week' : 'weeks'}</button></div></div>`;
}
function ledger(list, run) {
  if (!list.length) return '<p class="empty">No work here yet. Tap Add work to log your first one.</p>';
  return `<ul class="ledger">${list.map(e => `<li><div class="line"><b>${esc(e.work)}</b><b>${cash(e.pay)}</b></div>
    <div class="line small soft"><span>${day(e.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}, ${amount(e).toLowerCase()}</span>${run ? `<span>Total ${cash(run[e.id])}</span>` : ''}</div>
    <p class="tag ${e.status}">${label(e.status)}</p>${noteLine(e.note)}${noteLine(e.reviewNote, 'from-admin')}
    ${run && (e.status === 'Pending' || e.status === 'Question') ? `<div class="row"><button class="btn ${e.status === 'Question' ? 'main' : ''}" data-do="edit" data-id="${esc(e.id)}">${e.status === 'Question' ? 'Answer' : 'Change'}</button></div>` : ''}</li>`).join('')}</ul>`;
}
const reviewItem = (e, buttons) => `<li><div class="line"><h3>${esc(kid(e.personId))}: ${esc(e.work)}</h3><b>${cash(e.pay)}</b></div><p class="small soft">${day(e.date)}, ${amount(e).toLowerCase()}</p>
  ${e.status === 'Pending' ? '' : `<p class="tag ${e.status}">${label(e.status)}</p>`}${noteLine(e.note)}${e.reviewNote ? `<p class="note small from-admin">You wrote: ${esc(e.reviewNote)}</p>` : ''}<div class="row">${buttons}</div></li>`;

/* ---------- Forms ---------- */
const hoursText = h => h + (h === 1 ? ' hour' : ' hours');
// The set hours for hourly work, or what the admin changed this entry to.
function hoursOf(w, e) { return rateFor(w.id, e?.personId || S.me.id, S.today)?.unit === 'hour' ? (e?.workId === w.id && e.hours) || w.hours : 0; }
function entryForm(e, forKid) {
  const works = S.work.filter(w => w.active || (e && w.id === e.workId));
  return `<form id="entry" data-id="${esc(e?.id || newId('E'))}" data-edit="${e ? 1 : ''}">
  ${forKid ? `<div><label for="f-p">Child</label><select id="f-p" name="personId">${S.people.filter(p => p.active).map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>` : ''}
  <fieldset><legend>What did you do?</legend><div class="choices">${works.map(w => `<label><input type="radio" name="workId" value="${esc(w.id)}" required ${e?.workId === w.id ? 'checked' : ''}>${esc(w.name)}${hoursOf(w, e) ? `<span class="hint">${hoursText(hoursOf(w, e))}</span>` : ''}</label>`).join('')}</div></fieldset>
  <div><label for="f-d">Date</label><input id="f-d" type="date" name="date" max="${S.today}" value="${e?.date || S.today}" required></div>
  ${S.me.admin ? `<div id="f-hours" ${e && e.unit === 'hour' ? '' : 'hidden'}><label for="f-h">Hours <span class="hint">Half an hour is 0.5</span></label><input id="f-h" type="number" inputmode="decimal" name="hours" min="0.25" max="24" step="0.25" value="${e?.hours ?? 1}"></div>` : ''}
  <div><label for="f-n">${e?.status === 'Question' && !S.me.admin ? 'Your answer' : 'Note <span class="hint">You can leave this blank</span>'}</label><textarea id="f-n" name="note" maxlength="300">${esc(e?.note || '')}</textarea></div>
  <p class="pays" aria-live="polite">Pick the work to see the pay.</p><p class="error" role="alert"></p>
  <button class="btn main big" type="submit">${e ? (e.status === 'Question' && !S.me.admin ? 'Send answer' : 'Save changes') : 'Add work'}</button>
  ${e ? `<button class="btn danger" type="button" data-do="withdraw" data-id="${esc(e.id)}">Remove this entry</button>` : ''}</form>`;
}
function price(form) {
  const f = new FormData(form), out = form.querySelector('.pays'), hrs = form.querySelector('#f-hours');
  const editing = form.dataset.edit && by(S.entries, form.dataset.id), who = f.get('personId') || editing?.personId || S.me.id;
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
  sheet.innerHTML = `<h2 id="sheet-title" tabindex="-1">${esc(titleText)}</h2>${html}<button class="btn" type="button" data-do="close">Close</button>`;
  submit = onSubmit || null;
  sheet.showModal(); sheet.scrollTop = 0;
  const f = sheet.querySelector('#entry'); if (f) price(f);
}
const errorOf = form => form.querySelector('.error');
const reviewSend = (e, status, note, done, at) => change('review', { id: e.id, updated: e.updated, status, note }, done, at);
function noteSheet(e, status) {
  const deny = status === 'Denied';
  open(deny ? 'Deny this entry' : 'Ask a question', `<p>${esc(kid(e.personId))}: ${esc(e.work)}, ${day(e.date)}, ${money(e.pay)}</p><form><div><label for="q">${deny ? 'Why?' : 'What do you want to know?'}<span class="hint">They will see this</span></label><textarea id="q" name="note" maxlength="300" required></textarea></div>
  <p class="error" role="alert"></p><button class="btn ${deny ? 'danger' : 'main'}" type="submit">${deny ? 'Deny' : 'Send question'}</button></form>`,
  form => reviewSend(e, status, new FormData(form).get('note'), deny ? 'Denied.' : 'Question sent.', errorOf(form)));
}
function paySheet(id) {
  const due = S.entries.filter(e => e.personId === id && e.status === 'Approved').sort(oldFirst), total = sum(due), payId = newId('Y');
  open(`Pay ${kid(id)} ${money(total)}`, `<form><fieldset><legend>How are you paying?</legend><div class="choices">${['Cash', 'Check', 'Other'].map((m, i) => `<label><input type="radio" name="method" value="${m}" ${i ? '' : 'checked'}>${m}</label>`).join('')}</div></fieldset>
  <div id="checkno" hidden><label for="c">Check number <span class="hint">You can leave this blank</span></label><input id="c" name="check" inputmode="numeric" maxlength="20"></div>
  <div><label for="pd">Date paid</label><input id="pd" type="date" name="date" max="${S.today}" value="${S.today}" required></div>
  <div class="scroll">${entryTable(due)}</div><p class="error" role="alert"></p><button class="btn main big" type="submit">Record ${money(total)} paid</button></form>`,
  form => { const f = Object.fromEntries(new FormData(form)); return change('pay', { ...f, id: payId, personId: id, amount: total }, 'Payment recorded.', errorOf(form)); });
}
function didSheet(p) {
  open('What did you do with it?', `<form><fieldset><legend>${money(p.amount)} on ${longDay(p.date)}</legend><div class="choices">${['Deposited it', 'Kept it as cash', 'Something else'].map(d => `<label><input type="radio" name="did" value="${d}" required ${p.did === d ? 'checked' : ''}>${d}</label>`).join('')}</div></fieldset>
  <div><label for="dn">Note <span class="hint">You can leave this blank</span></label><textarea id="dn" name="note" maxlength="300">${esc(p.note)}</textarea></div><p class="error" role="alert"></p><button class="btn main big" type="submit">Save note</button></form>`,
  form => change('paymentNote', { id: p.id, ...Object.fromEntries(new FormData(form)) }, 'Note saved.', errorOf(form)));
}
function personSheet(p) {
  open(p ? 'Edit ' + p.name : 'Add a child', `<form><div><label for="pn">Name <span class="hint">They sign in with this name</span></label><input id="pn" name="name" maxlength="40" value="${esc(p?.name)}" required></div>
  <div><label for="pc">${p?.hasCode ? 'New 6-digit code' : '6-digit code'} <span class="hint">${p?.hasCode ? 'Leave blank to keep the current one' : 'They sign in with this code'}</span></label><input id="pc" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" ${p ? '' : 'required'}></div>
  ${p ? `<label class="check"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}><span>Can use the app</span></label>` : ''}<p class="error" role="alert"></p><button class="btn main" type="submit">${p ? 'Save changes' : 'Add child'}</button></form>`,
  form => { const f = new FormData(form); return change('savePerson', { id: p?.id, name: f.get('name'), code: f.get('code'), active: !p || f.has('active') }, 'Saved.', errorOf(form)); });
}
const rateFields = () => `<fieldset><legend>Paid</legend><div class="choices"><label><input type="radio" name="unit" value="hour" checked>Per hour</label><label><input type="radio" name="unit" value="flat">Flat amount</label></div></fieldset>
  <div class="two"><div><label for="ra">Rate in dollars</label><input id="ra" name="rate" type="number" inputmode="decimal" min="0.01" max="1000" step="0.01" value="10.00" required></div><div><label for="rf">Starts on</label><input id="rf" name="from" type="date" value="${S.today}" required></div></div>`;
const hoursField = h => `<label for="wh">Hours each time <span class="hint">Used when paid per hour. Children can't change it.</span></label><input id="wh" name="hours" type="number" inputmode="decimal" min="0.25" max="24" step="0.25" value="${h}" required>`;
function workSheet(w) {
  const rates = w ? S.rates.filter(r => r.workId === w.id).sort((a, b) => a.from < b.from ? 1 : -1) : [];
  open(w ? 'Edit ' + w.name : 'Add a kind of work', `<form id="wf"><div><label for="wn">Name</label><input id="wn" name="name" maxlength="40" value="${esc(w?.name)}" required></div>
  ${w ? `<label class="check"><input type="checkbox" name="active" ${w.active ? 'checked' : ''}><span>Children can choose this</span></label>${rates.some(r => r.unit === 'hour') ? `<div>${hoursField(w.hours)}</div>` : ''}` : rateFields() + `<div id="new-hours">${hoursField(1)}</div>`}<p class="error" role="alert"></p><button class="btn main" type="submit">${w ? 'Save changes' : 'Add work'}</button></form>
  ${w ? `<h2>Rates</h2><ul class="ledger">${rates.map(r => `<li><div class="line"><span><b>${rateText(r)}</b><br><span class="small soft">${r.personId ? esc(kid(r.personId)) + ' only, from ' : 'Everyone, from '}${longDay(r.from)}</span></span><button class="link act" data-do="rmrate" data-id="${esc(r.id)}">Remove</button></div></li>`).join('')}</ul>
  <h2>Set a new rate</h2><p class="small soft">It applies to work done on or after the start date. Work you already approved keeps its old rate.</p><form id="rf2">${rateFields()}<div><label for="rp">For</label><select id="rp" name="personId"><option value="">Everyone</option>${S.people.map(p => `<option value="${esc(p.id)}">${esc(p.name)} only</option>`).join('')}</select></div><p class="error" role="alert"></p><button class="btn main" type="submit">Set new rate</button></form>` : ''}`,
  form => {
    const f = Object.fromEntries(new FormData(form)), rate = Math.round(Number(f.rate) * 100);
    if (form.id === 'rf2') return change('addRate', { ...f, workId: w.id, rate }, 'New rate saved.', errorOf(form));
    return change('saveWork', w ? { id: w.id, name: f.name, active: !!f.active, hours: f.hours } : { ...f, rate }, 'Saved.', errorOf(form));
  });
}
const confirmSheet = (t, text, button, go) => open(t, `<form><p>${text}</p><p class="error" role="alert"></p><button class="btn danger" type="submit">${button}</button></form>`, form => go(errorOf(form)));

/* ---------- Pay stubs and reports ---------- */
const entryTable = list => `<table><thead><tr><th scope="col">Date</th><th scope="col">Work</th><th scope="col">Time</th><th scope="col" class="money">Pay</th></tr></thead><tbody>${list.map(e => `<tr><td>${day(e.date, { month: 'numeric', day: 'numeric', year: 'numeric' })}</td><td>${esc(e.work)}</td><td>${e.unit === 'hour' ? e.hours + ' hr' : 'Flat'}</td><td class="money">${money(e.pay)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">Total</td><td class="money">${money(sum(list))}</td></tr></tfoot></table>`;
function stub(p) {
  const list = S.entries.filter(e => e.paymentId === p.id).sort(oldFirst);
  return `<p><b>${esc(kid(p.personId))}</b><br>Paid ${longDay(p.date)} by ${esc(methodText(p).toLowerCase())}<br>Amount: <b>${money(p.amount)}</b></p>${p.did ? `<p>${esc(p.did)}</p>` : ''}<div class="scroll">${entryTable(list)}</div>`;
}
const inRange = r => ({ work: S.entries.filter(e => e.personId === r.personId && e.date >= r.from && e.date <= r.to && (e.status === 'Approved' || e.status === 'Paid')).sort(oldFirst), pays: S.payments.filter(p => p.personId === r.personId && p.date >= r.from && p.date <= r.to).sort(oldFirst) });
function reportBody(r) {
  const { work, pays } = inRange(r), kinds = [...new Set(work.map(e => e.work))];
  return `<dl class="sums"><div><dt>Earned in these dates</dt><dd>${cash(sum(work))}</dd></div><div><dt>Paid in these dates</dt><dd>${cash(sum(pays, 'amount'))}</dd></div><div><dt>Owed today</dt><dd>${cash(owedTo(r.personId))}</dd></div></dl>
  <h2 class="row">By kind of work</h2><table><thead><tr><th scope="col">Work</th><th scope="col">Entries</th><th scope="col" class="money">Pay</th></tr></thead><tbody>${kinds.map(k => { const l = work.filter(e => e.work === k); return `<tr><td>${esc(k)}</td><td>${l.length}</td><td class="money">${money(sum(l))}</td></tr>`; }).join('')}</tbody></table>
  <h2 class="row">Approved work</h2><div class="scroll">${entryTable(work)}</div>
  <h2 class="row">Payments</h2><table><thead><tr><th scope="col">Date</th><th scope="col">How</th><th scope="col">What they did</th><th scope="col" class="money">Amount</th></tr></thead><tbody>${pays.map(p => `<tr><td>${day(p.date, { month: 'numeric', day: 'numeric', year: 'numeric' })}</td><td>${esc(methodText(p))}</td><td>${esc([p.did, p.note].filter(Boolean).join(': '))}</td><td class="money">${money(p.amount)}</td></tr>`).join('')}</tbody></table>`;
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
  party.innerHTML = `<h2 id="party-title" tabindex="-1">${isNew ? 'You got paid!' : 'Your payment'}</h2><div class="stage">${pig('')}</div><p id="party-text" role="status">Tap to drop it in your piggy bank.</p>
  <button class="btn main big" data-do="drop">Open my payment</button><button class="btn" data-do="quiet" aria-pressed="${!!store.get(QUIET)}">${store.get(QUIET) ? 'Sound is off' : 'Sound is on'}</button>`;
  party.dataset.total = total; party._list = list; party._new = isNew;
  if (!party.open) party.showModal();
}
function dropCoins() {
  const stage = party.querySelector('.stage'), n = Math.max(6, Math.min(16, Math.round(party.dataset.total / 500)));
  const old = [...party.querySelectorAll('button')]; old.forEach(b => { b.disabled = true; b.classList.add('gone'); }); $('#party-text').textContent = 'Cha-ching!';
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

/* ---------- Taps ---------- */
const go = t => { tab = t; showAll = false; draw(); scrollTo(0, 0); app.querySelector('h1')?.focus(); };
const DO = {
  tab: b => go(b.dataset.tab), refresh: () => refresh(), retry: () => refresh(true), all: () => { showAll = true; draw(true); }, close: () => sheet.close(),
  signout: () => confirmSheet('Sign out?', 'You will need your name and code to get back in.', 'Sign out', () => signOut()),
  edit: b => { const e = by(S.entries, b.dataset.id); open(e.status === 'Question' && !S.me.admin ? 'Answer the question' : 'Change this entry', `${noteLine(e.reviewNote, 'from-admin')}${entryForm(e)}`); },
  addfor: () => S.people.some(p => p.active) ? open('Add work for a child', '<p class="soft">This is approved right away.</p>' + entryForm(null, true)) : toast('Add a child under Set up first.'),
  withdraw: b => { const e = by(S.entries, b.dataset.id); sheet.close(); confirmSheet('Remove this entry?', `${esc(e.work)}, ${longDay(e.date)}, ${money(e.pay)}`, 'Remove entry', at => change('withdrawEntry', { id: e.id, updated: e.updated }, 'Entry removed.', at)); },
  ok: b => reviewSend(by(S.entries, b.dataset.id), 'Approved', '', 'Approved.'), reopen: b => reviewSend(by(S.entries, b.dataset.id), 'Pending', '', 'Moved back to review.'),
  ask: b => noteSheet(by(S.entries, b.dataset.id), 'Question'), deny: b => noteSheet(by(S.entries, b.dataset.id), 'Denied'),
  pay: b => paySheet(b.dataset.id), did: b => didSheet(by(S.payments, b.dataset.id)), later: () => change('reminderDone', {}, () => 'Next reminder: ' + longDay(S.reminder.next) + '.'),
  stub: b => { const p = by(S.payments, b.dataset.id); open('Pay stub', stub(p) + `<button class="btn main" data-do="print-stub" data-id="${esc(p.id)}">Print or save as PDF</button>`); },
  'print-stub': b => { const p = by(S.payments, b.dataset.id); sheet.close(); printOut('Pay stub', stub(p)); },
  'print-report': () => printOut(`Chore pay report for ${kid(report.personId)}`, `<p>${longDay(report.from)} to ${longDay(report.to)}</p>${reportBody(report)}`), csv,
  undo: b => { const p = by(S.payments, b.dataset.id); confirmSheet('Undo this payment?', `${money(p.amount)} to ${esc(kid(p.personId))} on ${longDay(p.date)}. The work goes back to approved and unpaid.`, 'Undo payment', at => change('undoPayment', { id: p.id }, 'Payment undone.', at)); },
  person: b => personSheet(by(S.people, b.dataset.id)), work: b => workSheet(by(S.work, b.dataset.id)), rmrate: b => change('removeRate', { id: b.dataset.id }, 'Rate removed.', sheet.querySelector('.error')),
  replay: b => celebrate([by(S.payments, b.dataset.id)], false), drop: dropCoins,
  quiet: b => { const off = !store.get(QUIET); store.set(QUIET, off ? '1' : null); b.textContent = off ? 'Sound is off' : 'Sound is on'; b.setAttribute('aria-pressed', off); },
  'party-close': () => { party.close(); draw(); }, 'party-did': () => { const p = by(S.payments, party._list[0].id); party.close(); go('paid'); didSheet(p); }
};
document.addEventListener('click', ev => { const b = ev.target.closest('[data-do]'); if (b && !b.disabled) DO[b.dataset.do]?.(b); });
document.addEventListener('input', ev => {
  const form = ev.target.closest('form'); if (!form) return;
  if (form.id === 'entry') price(form);
  if (ev.target.name === 'method') $('#checkno').hidden = ev.target.value !== 'Check';
  if (form.id === 'wf' && ev.target.name === 'unit') { const box = $('#new-hours'); box.hidden = ev.target.value !== 'hour'; $('#wh').disabled = box.hidden; }
  if (form.id === 'report') { const f = Object.fromEntries(new FormData(form)); if (f.from && f.to) { report = f; $('#report-out').innerHTML = reportBody(f); } }
});
document.addEventListener('submit', async ev => {
  ev.preventDefault(); const form = ev.target, f = Object.fromEntries(new FormData(form)), at = errorOf(form);
  if (form.id === 'report' || busy) return;
  if (form.id === 'signin') {
    setBusy(true); at.textContent = '';
    try { const d = await send('signIn', f); token = d.token; store.set(KEY, token); S = d.state; loadedAt = Date.now(); tab = ''; draw(); celebrateNew(); }
    catch (e) { at.textContent = e.message; } finally { setBusy(false); }
  } else if (form.id === 'remind') change('saveReminder', { weeks: f.weeks, next: f.next, email: !!f.email }, 'Reminder saved.', at);
  else if (form.id === 'entry') {
    const old = form.dataset.edit && by(S.entries, form.dataset.id);
    if (!old && !form.dataset.sure) {
      const who = f.personId || S.me.id;
      if (S.entries.some(e => e.personId === who && e.workId === f.workId && e.date === f.date && e.status !== 'Denied')) { form.dataset.sure = 1; at.textContent = 'This work is already logged for that date. If you did it twice, tap Add work again.'; return; }
    }
    const done = old ? 'Saved.' : () => { const e = by(S.entries, form.dataset.id); return S.me.admin ? 'Work added.' : `Added ${money(e.pay)}. Total earned: ${money(sum(S.entries.filter(x => x.status !== 'Denied')))}.`; };
    if (await change(old ? 'editEntry' : 'addEntry', { ...f, id: form.dataset.id, updated: old?.updated }, done, at) && !old && !S.me.admin) go('work');
  } else if (submit) submit(form);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && Date.now() - loadedAt > 20000) refresh(true); });

/* ---------- Start ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (token && /^https?:/.test(URL_)) refresh(true); else drawSignIn();
})();
