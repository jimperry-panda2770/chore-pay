# How Chore Pay works

General guides, such as branches, versions, publishing and recovery, are in [PWA-Template](https://github.com/jimperry-panda2770/PWA-Template/tree/main/docs). This page covers only what is particular to this app.

## Three separate parts

| Part | Where | Who can see it |
| --- | --- | --- |
| The app | This public repository, published by GitHub Pages | Anyone. It has no names or pay |
| The script, `Code.gs` | The family's own Google account | Only Jim |
| The records | A private Google Sheet | The parent. Children see their own part, through the script |

The app sends every change to the script, and gets everything that person may see in return. **The script decides who may do what.** It isn't in this repository, so nothing here tests it. A mistake there isn't found by these checks.

## What is on the phone

**No names and no pay.** Those are asked for each time the app opens, and are gone when it closes.

| Name | Holds |
| --- | --- |
| `chorepay.token` | The sign-in: a long random number the script knows. It is removed when someone signs out, or after 30 days without opening the app |
| `chorepay.checks` | Steps checked off that weren't sent yet |
| `chorepay.quiet`, `.setup`, `.tour.` and a number | Sound, Hide this, and who saw the walkthrough |
| `chore-pay.look`, `.version`, `.used`, `.tasks` | Appearance, the version last opened, the last day it was used, and finished tasks |
| `chore-pay.phone`, `.stars`, `.outbox` | A random number for feedback, the last rating, and feedback waiting to be sent |
| `chore-pay.voter`, `.votes`, `.votes.draft`, `.votes.wait`, `.ideas` | Voting |

There are two beginnings, with and without a hyphen. Both stay. A renamed `chorepay.token` would sign everyone out.

## What the script sends back

```
{ version, today, me, people, work, rates, entries, payments, goals, feedback, reminder }
```

- `version` is the script's own number. `SCRIPT` in `app.js` is the oldest that works fully. With an older one, the parent sees a task to update it.
- `me` says who is signed in. `people` and `reminder` are only for the parent.
- `rates` have a start date, and may be for one child. That child's rate wins over everyone's.
- `entries` have a `status`: `Assigned`, `Pending`, `Question`, `Approved`, `Denied` or `Paid`. Money is in whole cents.
- `payments` have `parts` only when one was split.

### Rules that protect it

- The number of a new entry or payment is made on the phone. Trying again sends the same one, so it is saved once.
- A change to an entry sends back the `updated` it had. The script refuses if someone else changed it first.
- A payment sends the total the parent saw. The script refuses if it is different by then.

### Changing it is high risk

1. Say what changes in the app, and what changes in the script. They are published separately.
2. **The script goes first,** and has to keep working with the app people have now.
3. Teach the pretend script in `tests/browser/family.js` the same change, and write a test that also opens the older answer.
4. Before the real script changes, make a copy of the Google Sheet: **File**, then **Make a copy**.

## What leaves the phone

| To | When | What is sent |
| --- | --- | --- |
| The family's script (Google) | At opening, and with every change | The sign-in number and the change |
| Google sign-in | On the sign-in screen | What Google's own button sends. The app gets back a signed note |
| The App Feedback script (Google) | When someone presses Send | Stars, kind, comment, the version, whether it was the parent, and a random number for the phone. Which screen and look, unless that is unticked. A covered picture of the screen, only if its box is ticked. No name |
| The App Feedback script (Google) | When someone opens or sends Vote on ideas | To open it, only the app's name. To vote, the thumbs and a random number |

A child's comment also goes to the family's script with their name, so the parent can answer. The form says so.

The tests check each of these. A new address needs Jim's approval, and goes in both `hosts` in `scripts/app-facts.js` and the policy in `index.html`.

## The picture for feedback

Everything is covered unless it's marked `data-safe`. `markFixed()` in `app.js` marks a heading or button only when its whole text is in the list `FIXED`. Anything else is covered, so a new one is safe by default. **Never add a name, a kind of work, an amount or anything a person typed.** Choices that can be ticked always stay covered. `APP.context` names a screen from the same list. `tests/browser/standards.spec.js` opens every screen with made-up names, work and amounts, and fails if one is painted.

## The phone's Back button

The first tab is the first screen, and every other tab is one deeper. `goBack()` goes to the first one. The kit closes pop-ups, and asks before something typed is lost. On the first screen and when signing in, it needs a second press to leave.

## Offline use and updates

`sw.js` keeps a copy of every file except `privacy.html` under the app's version. Without a signal the app opens and says it can't reach the records. `config.js` is always asked for fresh first, so a new address arrives without an update.

A new version downloads in the background and waits for **Update now**. A download that fails is dropped, and the old version keeps working. Any change to a file people download needs a higher version. Otherwise it never reaches their phones.

## How it differs from the template

- It uses the shared kit since version 7.6.0, with `buttons: 'k'`, because `data-do` is the app's own. The kit has the look screen, the tasks for the parent and the 30-day sign-in.
- No `saves.js`, no `data.js` and no backup file: the records are in the Google Sheet, which has its own copies.
- The policy lets in Google's sign-in button, and the inline styles it needs.
- It is a family's own app: search engines are asked to stay away, and there is no share button.
- `steps.js` is the same file as in Family Chore Assignments.

## Steps and single chores

- `Steps.split()` turns a pasted list into steps on the phone. Nothing is sent until the parent saves the work, as with typed steps. `tests/unit/steps.test.js` has examples of what it understands.
- `oneSheet()` shows one assigned chore. **Later must never save, send or reorder anything.** A test compares the family's records before and after.
- The next chore opens from `change(…, after)`, once the final message has gone. Opened sooner, it would cover the message.
- The read aloud button beside a chore uses `Kit.speak()`, which refuses voices that aren't on the phone.
