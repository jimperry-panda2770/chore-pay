# Testing

## The commands

| Command | What it checks | Time |
| --- | --- | --- |
| `npm run check:syntax` | Every JavaScript and JSON file can be read | Seconds |
| `npm run lint` | Common code mistakes and unsafe habits (ESLint) | Seconds |
| `npm run check:pwa` | Manifest, icons, offline list, links, version, security policy | Seconds |
| `npm run check:kit` | The shared kit wasn't changed inside this app | Seconds |
| `npm run check:production` | Secrets, leftovers and size | Seconds |
| `npm run test:unit` | That the checks themselves work | Seconds |
| `npm run checks` | All of the above | About ten seconds |
| `npm run test:browser` | Browser tests in Chromium, at computer and phone sizes | About 20 minutes |
| `npm test` | Everything | About 20 minutes |

Run one file with `npx playwright test app`. Watch it happen with `npx playwright test app --headed --project=chromium`. After a failure, `npx playwright show-report` shows pictures and steps if you ran it with `--reporter=html`.

There is no build, so "production build" means: serve the real files in a folder the way GitHub Pages does, open the app, then open it again without a signal. Every browser test runs that way, at an address like `/chore-pay/`. Nothing is served at the top address, so an app that only works there fails.

## What the browser tests cover

| File | Covers |
| --- | --- |
| `app.spec.js` | Logging, steps, questions, approving, paying, split payments, assigning, rates, goals, reports, setting up, the walkthrough, tasks |
| `signin.spec.js` | Codes, Google, signing out, 30 days, and what a child is never shown |
| `feedback.spec.js` | Feedback, with a pretend answer, and exactly what is sent to whom |
| `vote.spec.js` | Voting on ideas, with a pretend list |
| `injection.spec.js` | Harmful code in everything a family can type, and in messages. Also that the security policy blocks code that gets through |
| `offline.spec.js` | Offline files, losing the signal, no names or pay on the phone, whether it can be installed |
| `update.spec.js` | Updates that wait, fail, or meet other apps' files |
| `layout.spec.js` | Every screen for the parent and for a child: five sizes, the largest words, accessibility in each theme, light and dark, button size |

**The tests never reach the family's real script.** `tests/browser/family.js` is a pretend one. It answers the way the app expects, but checks less than the real one does. **So these tests say nothing about whether the real script is safe or right.** The family in `tests/samples.js` is made up: Robin, Fern and Moss. The clock is set to noon on Wednesday, January 6, 2027.

`tests/browser/site.js` helps: `site.open(page, 'P1')` starts the app signed in as a child, and gives back the pretend script. `script.sent('pay')` shows what was asked, and `script.refuse(...)` makes it say no. `site.publish('99.1.0')` releases a pretend update, and `site.broken.add('app.js')` makes a download fail.

A new screen that shows words from people or a service belongs in `injection.spec.js`. Nothing adds it by itself.

## Known and not fixed yet

The tests name these.

- **Screen readers hear the wrong name for some pop-ups.** Both kinds use the same `id` for their title, so More, Help, Feedback and Appearance are announced with the name of the last other pop-up, or none. In `app.spec.js`.
- **On the smallest phones,** 320 by 568, some words run past their buttons: Calendar in the bottom row, and choices side by side in Appearance, Assign work and "What did you do with it?". Phones with wide letters show it most. With the largest words, some screens also scroll sideways. In `layout.spec.js`, with limits.
- **With the largest words on any phone,** Calendar and theme names run a little past their places. With wide letters, "Set up" in More and "Check for an update" do too. In `layout.spec.js`.
- **A very long word without spaces,** 30 letters or more, in the name of work or a step makes the page wider than a phone, so it scrolls sideways or shrinks. In `layout.spec.js`.
- **Headings that open are 43 pixels tall.** Our rule is 44. In `layout.spec.js`.

## Which browser

The tests run in **Chromium**, the engine inside Chrome and Edge. It is the only engine our apps support. Each test runs twice: at a computer's size (`chromium`) and at a phone's size with touch (`phone`).

Firefox and Safari aren't tested, so they may break without anyone noticing. That includes every iPhone and iPad. If someone in the family uses an app there, try it by hand before a release.

## What automatic tests can't show

Try these on a real phone after changing `sw.js`, the manifest or icons:

- [ ] Android, Chrome: install it, and open it from its icon in airplane mode
- [ ] Computer, Chrome or Edge: install it, and open it from its icon
- [ ] Optional, if anyone uses an iPhone (not supported): Safari, **Add to Home Screen**, and open it from its icon in airplane mode
- [ ] The icon isn't cut off, and the name fits under it
- [ ] Publish a small update: the message shows, **Later** and **Update now** both work, and you are still signed in
- [ ] Printing a report, and saving it as a PDF
- [ ] Sign in with Google, and with a code, against the real script
- [ ] Read aloud, with TalkBack turned on as well
- [ ] The phone's own largest text size

A phone-sized window on a computer isn't a phone. Never write that installing was tested on Android or iPhone unless someone did it.

## Good habits

- Fixing a bug? First write a test that fails because of it.
- After writing a test, break the app on purpose and see it fail.
- Never loosen a test just to make it pass. If it is wrong, say why in the pull request.
- Write down what wasn't tested.
