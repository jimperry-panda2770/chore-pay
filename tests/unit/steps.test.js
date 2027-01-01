'use strict';
// Turning a pasted list into steps. steps.js is the same file in both chore apps.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const box = { document: { addEventListener() {} } }; box.self = box; vm.createContext(box); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'steps.js'), 'utf8'), box);
const split = t => [...box.Steps.split(t)];
const LISTS = {
  'dashes and dots': ['- Sweep the floor\n• Mop\n\n* Dry it', ['Sweep the floor', 'Mop', 'Dry it']],
  'numbers': ['1. wash dishes\n2) dry dishes;\n(3) put away.', ['Wash dishes', 'Dry dishes', 'Put away']],
  'letters and the word step': ['a) Get a rag\nStep 2: Wipe\nstep 3 Done', ['Get a rag', 'Wipe', 'Done']],
  'boxes to tick, under a heading': ['Steps:\n[ ] Feed the fish\n[x] Clean the bowl\n☐ Wash your hands', ['Feed the fish', 'Clean the bowl', 'Wash your hands']],
  'numbers on one line': ['1. Sweep 2. Mop 3. Dry', ['Sweep', 'Mop', 'Dry']],
  'sentences': ['Get the mower out. Check the gas! Mow the front yard, then the back.', ['Get the mower out', 'Check the gas!', 'Mow the front yard, then the back']],
  'commas': ['sweep, mop, and dust', ['Sweep', 'Mop', 'Dust']], 'semicolons': ['Wash the car; dry it; park it', ['Wash the car', 'Dry it', 'Park it']],
  'amounts that only look like numbers of steps': ['2 cups of food\n10 minutes of reading\nMix 1.5 cups of soap', ['2 cups of food', '10 minutes of reading', 'Mix 1.5 cups of soap']],
  'short forms that aren’t the end of a sentence': ['Ask Mr. Green. Meet at 3 p.m. sharp.', ['Ask Mr. Green', 'Meet at 3 p.m. sharp']],
  'one plain step': ['Take a bath, then brush your teeth', ['Take a bath, then brush your teeth']], 'nothing but marks': ['  \n--\n•\n', []]
};
for (const [what, [from, to]] of Object.entries(LISTS)) test(`a list becomes steps: ${what}`, () => { assert.deepEqual(split(from), to); });
test('a very long line goes on in the next step, and no words are lost', () => { const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' '), l = split(`First\n${long}`); assert.ok(l.every(s => s.length <= box.Steps.LONG)); assert.equal(l.slice(1).join(' ').toLowerCase(), long); });
test('harmful or huge words stay plain words', () => { assert.deepEqual(split('<img src=x onerror=alert(1)>\n"two"'), ['<img src=x onerror=alert(1)>', '"two"']); const start = Date.now(); split('1. '.repeat(200000)); split('a, '.repeat(200000)); split(' '.repeat(200000)); assert.ok(Date.now() - start < 2000); });
