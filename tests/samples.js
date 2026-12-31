'use strict';
// A made-up family for the tests. Never use a real one. The day is Wednesday, January 6, 2027.
const NOON = '2027-01-06T12:00:00', TODAY = '2027-01-06', TOKEN = 'made-up-token';
const entry = (id, personId, workId, date, status, more = {}) => { const [work, unit, rate, hours] = { w1: ['Dishes', 'flat', 200, null], w2: ['Raking leaves', 'hour', 1000, 1.5], w3: ['Reading class', 'hour', 800, 1] }[workId]; return { id, personId, workId, work, date, status, unit, rate, hours, pay: unit === 'hour' ? Math.round(rate * hours) : rate, note: '', reviewNote: '', updated: '1', steps: [], assignedFor: status === 'Assigned' ? date : '', seriesId: '', paymentId: '', ...more }; };
/* What the family's script keeps. The parent sees all of it, and a child only their own part.
   Fern has work waiting, $15.00 approved, and assigned work with steps. Moss has a question to answer and one payment, not seen yet. */
const family = (more = {}) => ({
  version: 9, parent: { id: 'P0', name: 'Robin', admin: true, email: '', google: false, codes: true },
  people: [{ id: 'P1', name: 'Fern', active: true, hasCode: true, codes: true, email: 'fern@example.com', google: true }, { id: 'P2', name: 'Moss', active: true, hasCode: true, codes: true, email: '', google: false }],
  work: [{ id: 'w1', name: 'Dishes', active: true, hours: 1, steps: [] }, { id: 'w2', name: 'Raking leaves', active: true, hours: 1.5, steps: [] }, { id: 'w3', name: 'Reading class', active: true, hours: 1, steps: ['Have some water', 'Log in', 'Put things away'] }],
  rates: [{ id: 'r1', workId: 'w1', personId: '', from: '2026-01-01', unit: 'flat', rate: 200 }, { id: 'r2', workId: 'w2', personId: '', from: '2026-01-01', unit: 'hour', rate: 1000 }, { id: 'r3', workId: 'w3', personId: '', from: '2026-01-01', unit: 'hour', rate: 800 }],
  entries: [entry('e1', 'P1', 'w1', '2027-01-05', 'Pending', { note: 'All clean' }), entry('e2', 'P1', 'w2', '2027-01-04', 'Approved'), entry('e3', 'P1', 'w3', TODAY, 'Assigned'), entry('e4', 'P2', 'w1', '2027-01-05', 'Question', { reviewNote: 'The pans too?' }), entry('e5', 'P2', 'w2', '2027-01-02', 'Paid', { paymentId: 'y1' }), entry('e6', 'P1', 'w1', '2027-01-03', 'Denied', { reviewNote: 'Not finished' })],
  payments: [{ id: 'y1', personId: 'P2', date: '2027-01-03', amount: 1500, method: 'Check', check: '101', parts: null, did: '', note: '', seen: false }],
  goals: [{ id: 'g1', personId: 'P1', name: 'A kite', target: 4000, saved: 1000 }], feedback: [{ id: 'b1', personId: 'P1', kind: 'Idea', text: 'A dark picture', date: '2027-01-04', status: 'New', reply: '', seen: true, updated: '1' }],
  reminder: { weeks: 2, next: '2027-02-01', email: false }, ...more
});
// The same family with nothing that opens by itself.
const seen = d => ({ ...d, payments: d.payments.map(p => ({ ...p, seen: true })) });
const LOOK = { look: 'ocean', mode: 'light', text: 'normal', contrast: false };
const ideas = () => ({ ok: true, ideas: { limit: 2, week: '2027-01-03', now: [{ id: 'a', idea: 'A louder chime', group: 'Sounds' }, { id: 'b', idea: 'A bigger clock', more: 'For reading across the room.', group: 'Screens' }, { id: 'c', idea: 'More pictures', group: 'Screens' }], planned: [{ id: 'd', idea: 'A weekly look back', version: '9.0.0' }], live: [{ id: 'e', idea: 'A plain comment choice', version: '1.2.0' }] } });
module.exports = { NOON, TODAY, TOKEN, entry, family, seen, LOOK, ideas };
