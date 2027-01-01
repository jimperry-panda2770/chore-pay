'use strict';
// Steps for a chore: the starter lists, the editor for parents and the checklist for children. The same file is used in both chore apps.
{
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX = 20, LONG = 100;
const svg = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const UP = 'M12 19V5M6 11l6-6l6 6', DOWN = 'M12 5v14M6 13l6 6l6-6', X = 'M6 6l12 12M18 6L6 18', YES = 'M4.5 12.5l5 5l10-11', NO = 'M12 19a7 7 0 1 0 0-14a7 7 0 0 0 0 14z', AGAIN = 'M20 5v5h-5M20 10a8.2 8.2 0 1 0 .3 4';
const session = ['Everybody has had water', 'Everybody has used the bathroom', 'Turn on the computer and check that it’s charged or plugged in', 'Log in and open the session', 'Check the camera, microphone and sound', 'Get out anything needed for the session', 'Stay close by to help', 'Afterward, log out and put things away'];
// Each one has a name, the words that match it, and its steps. The first match wins.
const STARTERS = [
  ['Speech session', /speech|therap|telehealth|session/i, session],
  ['Online class', /class|lesson|school|tutor/i, ['Everybody has had water', 'Everybody has used the bathroom', 'Turn on the computer and check that it’s charged or plugged in', 'Log in and open the class', 'Check the camera, microphone and sound', 'Get out books, paper and pencils', 'Stay close by to help', 'Afterward, write down any homework', 'Log out and put things away']],
  ['Mowing', /mow|lawn|cut the grass/i, ['Put on closed shoes and eye protection', 'Pick up sticks, stones and toys', 'Check that people and pets are well away', 'Check the fuel or battery with the mower off', 'Mow in straight rows', 'Let the mower cool, then put it away', 'Sweep grass off the walks']],
  ['Shoveling snow', /shovel|snow/i, ['Dress warmly, with boots and gloves', 'Clear the steps and front walk', 'Clear the driveway', 'Clear around the mailbox', 'Push snow or lift small loads', 'Put down salt or sand where it’s icy', 'Put the shovel away']],
  ['Raking leaves', /rake|raking|leaves/i, ['Put on gloves and closed shoes', 'Rake the leaves into piles', 'Bag them or move them to the compost', 'Check the walks and corners', 'Put the rake away']],
  ['Dishwasher', /dishwasher/i, ['Put away the clean dishes', 'Scrape off leftover food', 'Load the dirty dishes', 'Add detergent', 'Start it', 'Wipe the counter and sink']],
  ['Dishes', /dish/i, ['Scrape off leftover food', 'Fill the sink with warm, soapy water', 'Wash glasses, then plates, then pans', 'Rinse everything', 'Dry the dishes and put them away', 'Wipe the counter and sink']],
  ['Laundry', /laundry|clothes|fold/i, ['Sort the clothes', 'Check the pockets', 'Wash them on the right setting', 'Move them to the dryer or hang them up', 'Clean the lint filter', 'Fold the clothes', 'Put them away']],
  ['Trash and recycling', /trash|garbage|rubbish|recycl|\bbins?\b/i, ['Collect trash from every room', 'Tie the bags closed', 'Take trash and recycling to the bins', 'Move the bins to the curb if it’s pickup day', 'Put in new bags', 'Wash your hands']],
  ['Bathroom', /bathroom|toilet|shower/i, ['Ask a grown-up which cleaners to use, and never mix them', 'Clear the counter', 'Clean the mirror and sink', 'Clean the tub or shower', 'Clean the toilet', 'Empty the trash', 'Clean the floor', 'Put out fresh towels']],
  ['Making the bed', /make.*\bbed\b|\bbed\b.*made/i, ['Pull up the sheet', 'Smooth the blanket', 'Put the pillows in place']],
  ['Kitchen', /kitchen|counter/i, ['Put food away', 'Clear and wash the dishes', 'Wipe the counters and table', 'Wipe the stove once it’s cool', 'Sweep the floor']],
  ['Vacuuming', /vacuum|hoover/i, ['Pick up things from the floor', 'Vacuum the open floor', 'Vacuum the edges and corners', 'Vacuum under furniture you can reach', 'Empty the vacuum if it’s full', 'Put the vacuum away']],
  ['Sweeping and mopping', /sweep|mop|floor/i, ['Pick up things from the floor', 'Sweep the whole floor', 'Mop, starting far from the door', 'Let it dry', 'Rinse the mop and put it away']],
  ['Dusting', /dust/i, ['Move small things out of the way', 'Dust from the top down', 'Put everything back', 'Shake out or wash the cloth']],
  ['Walking the dog', /walk/i, ['Put on the leash and check that it’s secure', 'Take bags', 'Walk for the agreed time', 'Clean up after the dog', 'Give fresh water when you’re back', 'Hang up the leash']],
  ['Litter box', /litter/i, ['Scoop the box', 'Tie up the bag and throw it out', 'Add litter if it’s low', 'Sweep around the box', 'Wash your hands']],
  ['Pet care', /\bpets?\b|\bdogs?\b|\bcats?\b|feed/i, ['Wash the food and water bowls', 'Give the right amount of food', 'Give fresh water', 'Put the food away', 'Wash your hands']],
  ['Setting the table', /table/i, ['Wipe the table', 'Put out plates', 'Put out forks, knives and spoons', 'Put out glasses and napkins']],
  ['Plants and garden', /plant|garden|weed/i, ['Check which plants feel dry', 'Water the dry ones', 'Pull weeds or take off dead leaves', 'Wipe up spills and put tools away']],
  ['Washing the car', /\bcar\b/i, ['Close the windows', 'Rinse off loose dirt', 'Wash from the top down', 'Rinse off the soap', 'Dry the car', 'Take out trash from inside', 'Put everything away']],
  ['Bedroom', /room|tidy/i, ['Make the bed', 'Put dirty clothes in the hamper', 'Put clean clothes away', 'Put toys and books away', 'Take out trash and dishes', 'Clear the floor']]
];
const startersFor = name => STARTERS.find(s => s[1].test(name))?.[2] || [];
// One step each, no blanks, no repeats
const clean = (list, max = MAX) => { const seen = new Set(); return list.map(t => String(t).replace(/\s+/g, ' ').trim().slice(0, LONG)).filter(t => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).slice(0, max); };

/* ---------- Turning pasted words into steps, by simple rules. Nothing leaves the device ---------- */
// What can stand in front of a step: a dash, a dot, a box to tick, a number or a letter
const FRONT = /^\s*(?:[-*+•‣◦·–—▪●○■□☐☑✓✔]|\[[ xX]?\]|(?:step\s*)?\(?\d{1,2}(?:[.):](?!\d)|\s+[-–—])|step\s+\d{1,2}\b|\(?[a-z][.)](?=\s))\s*/i;
const bare = t => { for (let was; was !== t;) { was = t; t = t.replace(FRONT, ''); } t = t.trim().replace(/[\s.;,]+$/, ''); return t && t[0].toUpperCase() + t.slice(1); };
const cut = (t, by) => t.split(by).map(x => x.trim()).filter(Boolean);
const sentences = t => cut(t, /(?<=[.!?])(?<!\b(?:Mr|Mrs|Ms|Dr|St|vs|a\.m|p\.m|e\.g|i\.e)\.)\s+(?=\S)/);
// One line can hold several steps: numbered, as sentences, or with semicolons or commas between them
function parts(t) {
  const numbered = cut(t, /(?:^|\s)(?=\(?\d{1,2}[.)]\s+\S)/); if (numbered.length > 1) return numbered;
  const semi = cut(t, ';'), said = sentences(t); if (semi.length > 1) return semi; if (said.length > 1) return said;
  const comma = cut(t, /,\s*(?:and then\s+|and\s+|then\s+)?/i); return comma.length > 2 ? comma : [t];
}
function split(text) {
  const lines = String(text).slice(0, 5000).split(/[\r\n\u2028]+/).map(t => t.trim()).filter(t => bare(t)), rows = lines.filter(t => !/:$/.test(t)), one = rows.length === 1;
  return rows.flatMap(t => one ? parts(t) : t.length > LONG ? sentences(t) : [t]).map(bare).filter(Boolean).flatMap(t => { // too long for one step: carry on in the next, between words
    const out = []; while (t.length > LONG) { const at = t.lastIndexOf(' ', LONG), n = at > LONG / 2 ? at : LONG; out.push(t.slice(0, n)); t = t.slice(n).trim(); } return [...out, t];
  }).filter(Boolean);
}

/* ---------- For parents: writing the steps ---------- */
const line = (t = '') => `<li><input name="step" maxlength="${LONG}" value="${esc(t)}" autocomplete="off"><span class="stp-b"><button type="button" data-step="up">${svg(UP)}</button><button type="button" data-step="down">${svg(DOWN)}</button><button type="button" data-step="del">${svg(X)}</button></span></li>`;
const word = n => n ? `Steps (${n})` : 'Steps';
const editor = list => `<details class="stp-ed"><summary>${word(list.length)}</summary><p class="small soft">Your child checks these off. You can leave them out.</p><ol>${list.map(line).join('')}</ol><p class="small" role="status"></p><div class="stp-a"><button class="btn" type="button" data-step="add">Add a step</button><button class="btn" type="button" data-step="suggest">Suggest steps</button><button class="btn" type="button" data-step="paste">Paste a list</button></div></details>`;
const read = form => clean([...form.querySelectorAll('[name=step]')].map(i => i.value));
function tidy(ed) {
  const l = [...ed.querySelectorAll('ol > li')];
  l.forEach((li, i) => { const n = i + 1; li.querySelector('input').setAttribute('aria-label', 'Step ' + n); const [u, d, x] = li.querySelectorAll('button'); u.disabled = !i; d.disabled = i === l.length - 1; u.setAttribute('aria-label', `Move step ${n} up`); d.setAttribute('aria-label', `Move step ${n} down`); x.setAttribute('aria-label', `Remove step ${n}`); });
  ed.querySelector('summary').textContent = word(l.length); ed.querySelector('[data-step=add]').disabled = l.length >= MAX;
}
function fill(ed, list) { // adds what isn't there yet
  const ol = ed.querySelector('ol'), now = [...ol.querySelectorAll('input')]; now.filter(i => !i.value.trim()).forEach(i => i.closest('li').remove());
  const have = clean(now.map(i => i.value)), all = clean([...have, ...list]).slice(have.length); ol.insertAdjacentHTML('beforeend', all.map(line).join('')); tidy(ed);
  const over = clean([...have, ...list], Infinity).length - have.length - all.length;
  ed.querySelector('[role=status]').textContent = over ? `Added ${all.length}. There’s room for ${MAX} steps, so ${over} ${over === 1 ? 'was' : 'were'} left out.` : all.length ? `Added ${all.length} step${all.length === 1 ? '' : 's'}. Change anything you like, then save.` : 'Those steps are already here.';
}
// The box for pasting opens in place of the buttons, and closes once its words are steps
const pasteBox = `<div class="stp-t"><label>Paste or type your list<textarea rows="6" maxlength="5000" placeholder="One step on each line, or a few sentences"></textarea></label><div class="stp-a"><button class="btn main" type="button" data-step="make">Make steps</button><button class="btn" type="button" data-step="nopaste">Don’t add</button></div></div>`;
function unpaste(ed) { ed.querySelector('.stp-t')?.remove(); ed.querySelector(':scope > .stp-a').hidden = false; ed.querySelector('[data-step=paste]').focus(); }
const addLine = (ed, after) => { if (ed.querySelectorAll('ol > li').length >= MAX) return; if (after) after.insertAdjacentHTML('afterend', line()); else ed.querySelector('ol').insertAdjacentHTML('beforeend', line()); tidy(ed); (after ? after.nextElementSibling : ed.querySelector('ol').lastElementChild).querySelector('input').focus(); };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-step]'); if (!b) return; const ed = b.closest('.stp-ed'), li = b.closest('li'), do_ = b.dataset.step;
  if (do_ === 'add') addLine(ed);
  if (do_ === 'del') { const near = li.nextElementSibling || li.previousElementSibling; li.remove(); tidy(ed); (near?.querySelector('input') || ed.querySelector('[data-step=add]')).focus(); }
  if (do_ === 'up' || do_ === 'down') { const to = do_ === 'up' ? li.previousElementSibling : li.nextElementSibling; if (!to) return; do_ === 'up' ? to.before(li) : to.after(li); tidy(ed); (b.disabled ? li.querySelector('button:not(:disabled)') : b).focus(); const n = [...li.parentNode.children].indexOf(li) + 1; ed.querySelector('[role=status]').textContent = `Now step ${n}.`; }
  if (do_ === 'paste') { ed.querySelector('.stp-p')?.remove(); ed.querySelector('[role=status]').textContent = ''; const row = ed.querySelector(':scope > .stp-a'); row.hidden = true; row.insertAdjacentHTML('beforebegin', pasteBox); ed.querySelector('.stp-t textarea').focus(); }
  if (do_ === 'nopaste') unpaste(ed);
  if (do_ === 'make') { const box = ed.querySelector('.stp-t textarea'), l = split(box.value); if (!l.length) { ed.querySelector('[role=status]').textContent = 'Paste or type a list first.'; box.focus(); return; } fill(ed, l); unpaste(ed); }
  if (do_ === 'suggest') {
    const f = ed.closest('form'), name = (f.querySelector('[name=n], [name=name]')?.value || '').trim(), l = startersFor(name); ed.querySelector('.stp-p')?.remove();
    if (l.length) return fill(ed, l);
    ed.querySelector('[role=status]').textContent = name ? 'Nothing for that name. Pick one that’s close.' : 'Pick one to start from.';
    ed.querySelector('.stp-a').insertAdjacentHTML('beforebegin', `<select class="stp-p" aria-label="Starter steps"><option value="">Choose a chore</option>${STARTERS.map((s, i) => [s[0], i]).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([t, i]) => `<option value="${i}">${t}</option>`).join('')}</select>`);
    const s = ed.querySelector('.stp-p'); s.onchange = () => { if (s.value !== '') { const l = STARTERS[s.value][2]; s.remove(); fill(ed, l); ed.querySelector('[data-step=suggest]').focus(); } }; s.focus();
  }
});
// Return adds the next step, instead of saving the whole form
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.name === 'step') { e.preventDefault(); addLine(e.target.closest('.stp-ed'), e.target.closest('li')); } });

// Saving with words still in the box would lose them, so it asks first
document.addEventListener('submit', e => { const box = e.target.querySelector?.('.stp-t textarea'); if (!box?.value.trim()) return; e.preventDefault(); e.stopImmediatePropagation(); const ed = box.closest('.stp-ed'); ed.open = true; ed.querySelector('[role=status]').textContent = 'Tap Make steps first, or Don’t add. Then save.'; box.focus(); }, true);

/* ---------- For children: checking them off. A step is { text, done, again } ---------- */
const fresh = list => (list || []).map(text => ({ text, done: false, again: false }));
const tick = (list, ticked) => list.map(s => { const done = ticked.includes(s.text); return { text: s.text, done, again: s.again && !done }; });
const count = list => { const n = list.filter(s => s.done).length; return n === list.length ? `All ${n === 1 ? '' : n + ' '}step${n === 1 ? '' : 's'} done` : `${n} of ${list.length} step${list.length === 1 ? '' : 's'} done`; };
const brief = list => `${list.filter(s => s.done).length} of ${list.length}`;
const boxes = list => list.length ? `<fieldset class="stp"><legend>Steps</legend><p class="small soft" role="status">${count(list)}</p>${list.map(s => `<label class="check"><input type="checkbox" name="tick" value="${esc(s.text)}" ${s.done ? 'checked' : ''}><span>${esc(s.text)}${s.again ? '<b class="stp-g">Please do this again</b>' : ''}</span></label>`).join('')}</fieldset>` : '';
const ticked = form => [...form.querySelectorAll('[name=tick]:checked')].map(i => i.value);
document.addEventListener('change', e => { if (e.target.name !== 'tick') return; const f = e.target.closest('.stp'), all = [...f.querySelectorAll('[name=tick]')]; f.querySelector('[role=status]').textContent = count(all.map(i => ({ done: i.checked }))); });

/* ---------- For the review: what was done, what wasn't, and what to do again ---------- */
const show = list => { if (!list.length) return ''; const left = list.filter(s => !s.done); return `<details class="stp-see"><summary>${count(list)}</summary><ul>${list.map(s => `<li class="${s.done ? 'y' : ''}">${svg(s.done ? YES : s.again ? AGAIN : NO)}<span>${esc(s.text)}<span class="sr">, ${s.done ? 'done' : s.again ? 'to do again' : 'not checked'}</span></span></li>`).join('')}</ul></details>${left.length && left.length < list.length ? `<p class="small">Not checked: ${left.map(s => esc(s.text)).join('. ')}.</p>` : ''}`; };
const pick = list => list.length ? `<fieldset class="stp"><legend>Steps to do again</legend>${list.map(s => `<label class="check"><input type="checkbox" name="again" value="${esc(s.text)}"><span>${esc(s.text)}</span></label>`).join('')}</fieldset>` : '';
const sendBack = (list, again) => list.map(s => again.includes(s.text) ? { text: s.text, done: false, again: true } : s);

self.Steps = { MAX, LONG, startersFor, clean, split, editor, tidy: root => root.querySelectorAll('.stp-ed').forEach(tidy), read, fresh, tick, count, brief, boxes, ticked, show, pick, sendBack, AGAIN_NOTE: 'Please do the marked steps again.' };
}
