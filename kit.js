'use strict';
{
// The parts every one of these apps shares: sheets, feedback and ratings, updates, changelog, sharing, installing, read aloud.
// Nothing here is about one app. The app gives its name, version, notes and addresses in version.js.
const $ = (s, el = document) => el.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return JSON.parse(localStorage.getItem(APP.id + '.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(APP.id + '.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''));
const ICONS = {
  apps: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', info: 'M12 2.8a9.2 9.2 0 1 0 0 18.4a9.2 9.2 0 1 0 0-18.4M12 11v6M12 7.2v.1',
  look: 'M12 3a9 9 0 1 0 0 18c1.600 0 2-1 1.600-2.200c-.5-1.500.4-2.800 2-2.800h2.200c2 0 3.200-1.400 3.200-3.500c0-5.300-4-9.500-9-9.500M7.500 11.500h.1M10.500 7.500h.1M15 8h.1', refresh: 'M20 5v5h-5M20 10a8.200 8.200 0 1 0 .3 4', out: 'M14 4H5v16h9M10 12h11M17 8l4 4l-4 4',
  walk: 'M7 4l13 8l-13 8z',
  note: 'M9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0zm0 0V5l11-2v12m0 0a3 3 0 1 1-6 0a3 3 0 0 1 6 0z', off: 'M3 3l18 18', talk: 'M4 5h16v11H11l-5 4v-4H4z', help: 'M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM9.5 9.5a2.6 2.6 0 1 1 3.7 2.5c-.8.4-1.2.9-1.2 1.7M12 16.8v.1',
  more: 'M5 12h.1M12 12h.1M19 12h.1', gear: 'M12 15.5a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7zM12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7', share: 'M12 15V3m0 0L8 7m4-4l4 4M6 11H5v10h14V11h-1',
  phone: 'M7 2.5h10v19H7zM11 18.5h2', star: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z', aloud: 'M14.6 2.08a1 1 0 0 1 1.32-.49c.26.14 0 0 0 0h.01l.02.02.3.16q.31.15.8.49c.65.43 1.5 1.1 2.32 2.01A10.8 10.8 0 0 1 22 13.13a1 1 0 0 1-1.98-.26 8.8 8.8 0 0 0-2.13-7.27 10 10 0 0 0-2.8-2.19 1 1 0 0 1-.49-1.33M9.92 4.63a1 1 0 0 0-1.86 0l-5.5 14a1 1 0 0 0 1.86.74L6.15 15h5.7l1.72 4.37a1 1 0 0 0 1.86-.74zM11.07 13H6.93L9 7.73zm4.38-7.4a1 1 0 0 0-.9 1.8c.3.14.8.57 1.23 1.26.42.67.72 1.48.72 2.34a1 1 0 0 0 2 0c0-1.31-.45-2.5-1.03-3.41a5.6 5.6 0 0 0-2.02-1.98', speak: 'M4 9.5v5h3.5L12 18.5v-13L7.500 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11', news: 'M5 4h14v16H5zM8.500 8.500h7M8.500 12h7M8.500 15.500h4', stop: 'M7 7h10v10H7z'
};
// The read aloud icon is from Fluent System Icons, copyright (c) Microsoft Corporation, used under the MIT License: https://github.com/microsoft/fluentui-system-icons
const icon = (n, slash) => `<svg class="ico${n === 'more' ? ' fat' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path${n === 'aloud' ? ' fill="currentColor" stroke="none"' : ''} d="${ICONS[n]}${slash ? ICONS.off : ''}"/></svg>`;
const sheet = $('#ksheet'), say = t => { $('#ksay').textContent = ''; setTimeout(() => { $('#ksay').textContent = t; }, 60); };
let toastT = 0; const toast = t => { const e = $('#ktoast') || $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { e.className = ''; }, 4500); };
const ACTIONS = {}; let onClose = null;

/* ---------- Sheets ---------- */
function open(title, html, closeWord = 'Close') {
  hush(); onClose = null;
  sheet.innerHTML = `<div class="bar"><h2 id="ksheet-title" tabindex="-1">${title}</h2>${speech ? `<button class="round" type="button" data-k="read" aria-label="Read this aloud">${icon('aloud')}</button>` : ''}</div><div class="body">${html}</div><div class="foot"><button class="btn" type="button" data-k="close">${closeWord}</button></div>`;
  if (!sheet.open) sheet.showModal(); $('.body', sheet).scrollTop = 0; $('#ksheet-title').focus({ preventScroll: true });
}
const close = () => { if (sheet.open) sheet.close(); };
sheet.addEventListener('close', () => { hush(); const f = onClose; onClose = null; f?.(); });
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b && ACTIONS[b.dataset.k]) ACTIONS[b.dataset.k](b, e); });
const row = (ico, text, act, now = '') => `<button class="line" type="button" data-k="${act}">${icon(ico)}<span>${text}</span>${now ? `<small>${now}</small>` : ''}</button>`;
ACTIONS.close = close;

/* ---------- Read aloud, with the phone's own voices ---------- */
const speech = window.speechSynthesis; let reading = 0;
// Only voices stored on this device: some others send the words, which can be names and pay, over the internet.
const ownVoice = () => { const v = (speech?.getVoices() || []).filter(x => x.localService && /^en/i.test(x.lang)); return v.find(x => x.default) || v.find(x => /^en.US/i.test(x.lang)) || v[0]; };
const voices = () => { document.documentElement.dataset.voice = ownVoice() ? 'yes' : 'no'; }; voices(); speech?.addEventListener?.('voiceschanged', voices); setTimeout(voices, 1500);
function hush() { reading++; try { speech?.cancel(); } catch { /* nothing to stop */ } document.querySelectorAll('.now-reading').forEach(x => x.classList.remove('now-reading')); const b = $('[data-k=read].on'); if (b) { b.classList.remove('on'); b.innerHTML = icon('aloud'); b.setAttribute('aria-label', b.dataset.label || 'Read this aloud'); } }
function speak(text) { const v = ownVoice(); if (!v) return; try { speech.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; speech.speak(u); } catch { /* no voice here */ } }
// What a piece of the screen says, without the names of its buttons
const wordsIn = p => { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), out = []; for (let n; (n = w.nextNode());) { const e = n.parentElement, b = e.closest('button, select, svg, [aria-hidden=true], .sr, .hide'); if (n.data.trim() && (!b || !p.contains(b) || b.matches('.item, .line, .ln')) && e.checkVisibility?.() !== false) out.push(n.data.trim()); } return out.join(' ').replace(/ ([,.])/g, '$1'); };
ACTIONS.read = b => {
  if (b.classList.contains('on') || !ownVoice()) return hush();
  hush(); const run = reading, box = b.closest('dialog') || $('main') || document.body;
  const parts = [...box.querySelectorAll('[data-read],h1,h2,h3,p,li,summary,dt,dd,label,small,.nums > div,button.ln,tr,.line,.big,.alt')].filter(x => (x.offsetParent || x.closest('dialog')) && !x.closest('.foot') && !x.closest('[aria-hidden=true]') && !x.parentElement.closest('[data-read],li,p,label,.nums > div,button.ln'));
  b.dataset.label = b.getAttribute('aria-label'); b.classList.add('on'); b.innerHTML = icon('stop'); b.setAttribute('aria-label', 'Stop reading');
  let i = 0; const next = () => {
    if (run !== reading) return; parts[i - 1]?.classList.remove('now-reading'); const p = parts[i++]; if (!p) return hush();
    const t = p.dataset.read || wordsIn(p); if (!t) return next();
    p.classList.add('now-reading'); p.scrollIntoView({ block: 'nearest' });
    const u = new SpeechSynthesisUtterance(t), v = ownVoice(); if (!v) return hush(); u.voice = v; u.lang = v.lang; u.onend = next; u.onerror = () => { if (run === reading) hush(); }; speech.speak(u);
  }; next();
};

/* ---------- Feedback and ratings: kept on the phone until they have been received ---------- */
const phoneId = () => { let p = store.get('phone'); if (!p) store.set('phone', p = newId()); return p; };
const WORDS5 = ['', 'Not good', 'Could be better', 'It’s okay', 'Good', 'Love it'];
ACTIONS.feedback = () => {
  const had = store.get('stars') || 0, waiting = (store.get('outbox') || []).length;
  open('Feedback', `<form id="fb"><fieldset class="stars"><legend>How do you like it?</legend>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="stars" value="${n}" ${n === had ? 'checked' : ''}><span class="sr">${n} ${n === 1 ? 'star' : 'stars'}: ${WORDS5[n]}</span>${icon('star')}</label>`).join('')}<output>${had ? WORDS5[had] : 'Tap a star'}</output></fieldset>
    <fieldset class="seg"><legend>What would you like to tell us?</legend>${['Idea', 'Problem', 'Question', 'Comment'].map((k, i) => `<label><input type="radio" name="kind" value="${k}" ${i ? '' : 'checked'}><span>${k}</span></label>`).join('')}</fieldset>
    <label class="field">Comment <span class="soft">(optional)</span><textarea name="comment" rows="4" maxlength="${APP.max || 1000}"></textarea></label>
    <p class="err" role="alert"></p><button class="btn main" type="submit">Send</button><p class="soft small">Sends your stars, comment and the app’s version. No name or email.${APP.careful ? ' ' + APP.careful() : ''}${waiting ? ` ${waiting} waiting to be sent.` : ''}</p></form>`, 'Cancel');
  const f = $('#fb'), once = newId(); f.oninput = e => { if (e.target.name === 'stars') $('output', f).textContent = WORDS5[e.target.value]; };
  f.onsubmit = async e => {
    e.preventDefault(); const d = new FormData(f), stars = +d.get('stars') || 0, comment = d.get('comment').trim();
    if (!comment && (!stars || stars === had)) { $('.err', f).textContent = stars ? 'Change your stars or add a comment.' : 'Tap a star or write a comment.'; return; }
    const go = $('.main', f); go.disabled = true;
    // Some apps also keep it in the app, so it can be answered there. That comes first.
    const why = comment && APP.also ? await APP.also({ id: once, kind: d.get('kind'), comment }).then(() => '', x => x.message) : ''; if (why) { $('.err', f).textContent = why; go.disabled = false; return; }
    const box = store.get('outbox') || []; box.push({ app: APP.id, id: once, phone: phoneId(), version: APP.version, stars: stars === had ? 0 : stars, kind: comment ? d.get('kind') : 'Rating', comment, admin: self.ROLE === 'admin' });
    if (!store.set('outbox', box.slice(-20))) { $('.err', f).textContent = 'This phone wouldn’t save it. Check that private browsing is off.'; return; }
    if (stars) store.set('stars', stars);
    Working.show('Sending…'); const left = await sendBox(); close(); Working.done(left ? 'Saved. It will be sent later, by itself.' : 'Sent. Thank you!');
  };
};
let sending = null;
const sendBox = () => sending ||= (async () => {
  let box = store.get('outbox') || [];
  while (APP.inbox && box.length) {
    let ok = false; try { const r = await fetch(APP.inbox, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(box[0]), signal: AbortSignal.timeout(20000) }); ok = (await r.json()).ok === true; } catch { /* no signal */ }
    if (!ok) break; const id = box[0].id; box = (store.get('outbox') || []).filter(m => m.id !== id); store.set('outbox', box);
  }
  return box.length;
})().finally(() => { sending = null; });
addEventListener('online', () => sendBox());
// For an app with its own feedback screen: keeps a copy without the name, and sends it.
const sendRating = async ({ stars, kind, comment }) => { const had = store.get('stars') || 0, box = store.get('outbox') || []; if (!comment && (!stars || stars === had)) return; box.push({ app: APP.id, id: newId(), phone: phoneId(), version: APP.version, stars: stars === had ? 0 : stars || 0, kind: comment ? kind : 'Rating', comment: comment || '', admin: self.ROLE === 'admin' }); store.set('outbox', box.slice(-20)); if (stars) store.set('stars', stars); return sendBox(); };
const readBtn = () => speech ? `<button class="rd" type="button" data-k="read" aria-label="Read this aloud">${icon('aloud')}</button>` : '';

/* ---------- Install ---------- */
let offer = null; const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; });
addEventListener('appinstalled', () => { offer = null; toast(`Installed. Look for ${APP.name} on your Home Screen.`); });
ACTIONS.install = () => {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), droid = /Android/.test(ua);
  const W = [['Android phone', ['Open this page in Chrome.', 'Tap the three dots at the top right.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.'], droid], ['iPhone or iPad', ['Open this page in Safari.', 'Tap the Share button, the square with an arrow pointing up.', 'Tap <b>Add to Home Screen</b>.'], ios], ['Computer', ['Open this page in Chrome or Edge.', 'Click the install icon at the right end of the address bar.'], !ios && !droid]].sort((a, b) => b[2] - a[2]);
  open('Put it on your phone', installed() ? '<p>It’s already installed. You’re using it now.</p>' : `<p>It opens from its own icon and works like any other app.</p>${offer ? '<button class="btn main" type="button" data-k="installnow">Install now</button>' : ''}${W.map((w, i) => `<details ${i ? '' : 'open'}><summary>${w[0]}</summary><ol>${w[1].map(t => `<li>${t}</li>`).join('')}</ol></details>`).join('')}`);
};
ACTIONS.installnow = async () => { const o = offer; offer = null; close(); if (o) { o.prompt(); try { await o.userChoice; } catch { /* closed */ } } };

/* ---------- Help, credits and what's new ---------- */
const newer = (a, b) => { const x = String(a).split('.'), y = String(b).split('.'); for (let i = 0; i < 3; i++) if ((+x[i] || 0) !== (+y[i] || 0)) return (+x[i] || 0) > (+y[i] || 0); return false; };
// Notes written for one kind of person are shown only to them. self.ROLE is 'admin', 'user', or empty before sign-in.
const itemsOf = n => [...n.items.flatMap(t => typeof t === 'string' ? t : t[self.ROLE] || t[self.ROLE === 'user' ? 'child' : ''] || []), ...(self.ROLE === 'admin' && n.admin || [])];
const notes = (list, from) => list.map(n => `<details ${n === list[0] || (from && newer(n.version, from)) ? 'open' : ''}><summary>Version ${esc(n.version)}, ${esc(n.date)}${from && newer(n.version, from) ? ' <span class="tag">New</span>' : ''}</summary><ul>${itemsOf(n).map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>`).join('');
// extra: longer topics that only show up in a search
function help(topics, lead = '', extra = []) {
  open('Help', `<p class="ver" data-read="${APP.name}, version ${APP.version}">Version ${APP.version}</p><label class="field"><span class="sr">Search Help</span><input id="hs" type="search" placeholder="Search Help" autocomplete="off"></label><div id="hl">${lead}${topics.map(([t, b]) => `<details class="topic" name="help"><summary>${t}</summary>${b.map(p => `<p>${p}</p>`).join('')}</details>`).join('')}${row('news', 'What’s new', 'news')}</div><p id="hn" class="soft" hidden>Nothing found. Try a different word.</p>`);
  const news = APP.notes.flatMap(n => itemsOf(n).map(t => [`Version ${n.version}`, t])), all = $('#hl').innerHTML;
  $('#hs', sheet).oninput = e => {
    const q = e.target.value.trim().toLowerCase(), l = $('#hl'); if (!q) { l.innerHTML = all; $('#hn').hidden = true; return; }
    const hit = topics.concat(extra).filter(([t, b]) => (t + ' ' + b.join(' ')).replace(/<[^>]+>/g, '').toLowerCase().includes(q)), nh = news.filter(n => n[1].toLowerCase().includes(q));
    l.innerHTML = hit.map(([t, b]) => `<h3>${t}</h3>${b.map(p => `<p>${p}</p>`).join('')}`).join('') + nh.map(n => `<h3>${n[0]}</h3><p>${esc(n[1])}</p>`).join(''); $('#hn').hidden = !!(hit.length + nh.length); say(hit.length + nh.length ? `${hit.length + nh.length} found` : 'Nothing found');
  };
}
ACTIONS.apps = () => { if (!APP.more) return; const a = document.createElement('a'); a.href = APP.more; a.target = '_blank'; a.rel = 'noopener'; a.click(); };
ACTIONS.credits = () => open('About this app', `<p class="by">Made by Jim Perry and Claude.</p><dl><dt>Jim Perry</dt><dd>The idea, the decisions and the testing</dd><dt>Claude</dt><dd>The design, code and writing. Claude is an AI made by Anthropic.</dd></dl>${APP.thanks ? `<p>${APP.thanks}</p>` : ''}${APP.more ? `<p><a class="btn" href="${esc(APP.more)}" target="_blank" rel="noopener">See more of our apps</a></p>` : ''}<p class="soft small">${APP.name}, version ${APP.version}</p>`);

/* ---------- Updates: a new version downloads quietly, then waits for a yes ---------- */
let reg = null, ready = null, wanted = false, cameFrom = null;
ACTIONS.news = () => open('What’s new', `<p>You have version ${APP.version}.</p>${ready ? `<h3>Ready to install</h3>${notes(ready.app.notes.filter(n => newer(n.version, APP.version)), APP.version)}<button class="btn main" type="button" data-k="update">Update now</button><h3>Already installed</h3>` : ''}${notes(APP.notes, cameFrom)}${ready ? '' : '<button class="btn" type="button" data-k="check">Check for an update</button>'}`);
function banner() {
  const u = $('#update'); if (!ready) { u.innerHTML = ''; return; }
  const n = ready.app.notes.filter(x => newer(x.version, APP.version));
  u.innerHTML = `<div class="up"><p><b>Update ready: ${APP.version} to ${esc(ready.app.version)}</b><br>${esc(n[0]?.main || 'Small fixes.')}</p><div><button class="btn main" type="button" data-k="update">Update now</button><button class="btn" type="button" data-k="news">What’s new</button><button class="btn" type="button" data-k="later">Later</button></div></div>`;
}
ACTIONS.later = () => { $('#update').innerHTML = ''; };
ACTIONS.update = b => { wanted = true; b.disabled = true; Working.show('Updating…'); const w = reg?.waiting; if (w) w.postMessage('update'); else location.reload(); setTimeout(() => location.reload(), 6000); };
ACTIONS.check = async b => { b.disabled = true; Working.show('Checking for updates…'); let missed = false; try { await reg.update(); await new Promise(ok => setTimeout(ok, 2500)); } catch { missed = true; } b.disabled = false; if (missed) Working.fail('Couldn’t check. Try again with a signal.'); else Working.done(ready ? 'An update is ready.' : reg.installing ? 'An update is on its way. A message will say when it’s ready.' : 'You have the latest version.'); };
async function found(w) {
  const app = await new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = e => ok(e.data); w.postMessage('about', [c.port2]); setTimeout(() => ok(null), 3000); });
  if (!app) return; if (app.version === APP.version) { w.postMessage('update'); return; }
  ready = { app }; if (APP.busy?.()) APP.waiting?.(); else banner();
}
function startUpdates(before) { // before: the version last seen, for apps that kept it somewhere else
  const LAST = store.get('version') || before;
  if (LAST && newer(APP.version, LAST)) { cameFrom = LAST; $('#update').innerHTML = `<div class="up"><p><b>Updated to version ${APP.version}</b></p><div><button class="btn" type="button" data-k="news">What’s new</button><button class="btn" type="button" data-k="later">OK</button></div></div>`; }
  store.set('version', APP.version); sendBox();
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (wanted) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    reg = r; if (r.waiting && had) found(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) found(w); }); });
    let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); r.update().catch(() => {}); sendBox(); } });
  }).catch(() => {});
}

/* ---------- Looks ---------- */
const TEXTS = { normal: 'Standard', large: 'Large', xl: 'Larger', xxl: 'Largest' }, MODES = { auto: 'Match my phone', light: 'Light', dark: 'Dark' };
const seg = (name, set, now) => `<div class="seg">${Object.entries(set).map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${v === now ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;

/* ---------- Small helpers ---------- */
// Theme tiles: { key: 'Name' }. Each tile's swatch is drawn by kit.css as .sw-key
const looks = (set, now) => `<div class="looks">${Object.entries(set).map(([k, t]) => `<label class="sw-${k}"><input type="radio" name="look" value="${k}" ${k === now ? 'checked' : ''}><i aria-hidden="true"></i><span>${t}</span></label>`).join('')}</div>`;
const tick = (name, on, text) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}>${text}</label>`;

/* ---------- Things for the admin to do ---------- */
// A task is { id, title, steps: [...], url, open }. Ones in version.js are ticked off by hand. Ones from APP.checks go away by themselves once they're done.
const allTasks = () => self.ROLE !== 'admin' ? [] : [...(APP.checks?.() || []).map(t => ({ ...t, auto: true })), ...(APP.tasks || [])];
const taskDone = () => store.get('tasks') || {};
const openTasks = () => allTasks().filter(t => t.auto || !taskDone()[t.id]);
const later = new Set(); // hidden until the app is opened again
const taskHtml = t => `<div class="task"><h3>${esc(t.title)}</h3><ol>${t.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><div class="duo">${t.url ? `<a class="btn main" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">${esc(t.open || 'Open Google')}</a>` : ''}${t.go ? `<button class="btn main" type="button" data-k="${esc(t.go)}">${esc(t.open)}</button>` : ''}${t.auto ? '' : `<button class="btn" type="button" data-k="taskdone" data-id="${esc(t.id)}">Done</button>`}</div></div>`;
// The card at launch. Returns nothing when there's nothing to do.
const taskCard = () => { const l = openTasks().filter(t => !later.has(t.id)); return l.length ? `<section class="kcard" aria-label="For you to do"><h2>${l.length === 1 ? 'One thing' : l.length + ' things'} for you to do</h2><p>${l.map(t => esc(t.title)).join('. ')}.</p><div class="duo"><button class="btn main" type="button" data-k="tasks">Show me how</button><button class="btn" type="button" data-k="tasklater">Later</button></div></section>` : ''; };
ACTIONS.tasks = () => {
  const l = openTasks(), d = taskDone(), was = (APP.tasks || []).filter(t => d[t.id]);
  open('For you to do', `${l.length ? l.map(taskHtml).join('') : '<p>Nothing right now. If an update ever needs you to do something in Google, it shows here and when you open the app.</p>'}${was.length ? `<h3>Finished</h3><ul>${was.map(t => `<li>${esc(t.title)} <span class="soft">${esc(d[t.id])}</span></li>`).join('')}</ul>` : ''}`);
};
ACTIONS.taskdone = b => { store.set('tasks', { ...taskDone(), [b.dataset.id]: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) }); ACTIONS.tasks(); document.querySelectorAll('.kcard').forEach(x => { x.outerHTML = taskCard(); }); APP.redraw?.(); };
ACTIONS.tasklater = () => { openTasks().forEach(t => later.add(t.id)); document.querySelectorAll('.kcard').forEach(x => x.remove()); APP.redraw?.(); };

/* ---------- Sign-in ends when the app hasn't been opened for a while ---------- */
const unused = days => { const last = store.get('used'); store.set('used', Date.now()); return !!last && Date.now() - last > days * 864e5; };
document.addEventListener('visibilitychange', () => { if (!document.hidden && store.get('used')) store.set('used', Date.now()); });

/* ---------- Appearance, for apps that don't have their own screen for it ---------- */
const LOOKS = { green: 'Green', ocean: 'Ocean', sunset: 'Sunset', grape: 'Grape', graphite: 'Graphite', fantastic: 'Fantastic' };
let L = store.get('look') || {}; L = { look: LOOKS[L.look] ? L.look : 'green', mode: MODES[L.mode] ? L.mode : 'auto', text: TEXTS[L.text] ? L.text : 'normal', contrast: L.contrast === true };
function paint() { Object.assign(document.documentElement.dataset, { look: L.look, mode: L.mode, text: L.text, contrast: L.contrast ? 'high' : '' }); }
ACTIONS.look = () => {
  open('Appearance', `<form id="lookf"><fieldset><legend>Colors</legend>${looks(LOOKS, L.look)}</fieldset><fieldset><legend>Light or dark</legend>${seg('mode', MODES, L.mode)}</fieldset><fieldset><legend>Text size</legend>${seg('text', TEXTS, L.text)}</fieldset>${tick('contrast', L.contrast, 'High contrast')}<p class="soft small">Only for you, on this phone. ${APP.fixed || ''}</p></form>`);
  const f = $('#lookf'); f.onsubmit = e => e.preventDefault(); f.onchange = () => { const d = new FormData(f); L = { look: d.get('look'), mode: d.get('mode'), text: d.get('text'), contrast: d.has('contrast') }; store.set('look', L); paint(); APP.resized?.(); };
};
const lookName = () => LOOKS[L.look];


paint();
self.Kit = { ACTIONS, open, close, help, row, icon, store, hush, speech, notesFor: itemsOf, startUpdates, taskCard, openTasks, unused, installed, lookName, sendRating, readBtn };
}
