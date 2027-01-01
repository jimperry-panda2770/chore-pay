# Changelog

What changed in each version, for developers. People using the app see the notes in `version.js` instead.
The newest version is first, and must match `version` in `version.js`. The checks fail if it doesn't.

Use these headings when they apply: Added, Changed, Fixed, Removed, Security, **Saved data** (any change to what is stored, and how it is upgraded).

Versions up to 7.5.0 were copied from `version.js` when this file was started. Older ones than 4.0.0 weren't written down.

## [7.7.2] - 2027-01-01

### Added
- `npm run check:standards`, with this app's answers in `scripts/standards-here.json`. It only warns. The workflow and skills use it.

### Changed
- Shared kit **2.3.1**. The walkthroughs for the parent and for children use `Kit.walk()`. Setup keeps its own window, because people type in it.
- The kit keeps its short messages above the buttons at the bottom, so the app's own style for that is gone.
- Feedback from a setup step says Setup. Before, it said Walkthrough.

### Saved data
- No change. Who has seen the walkthrough is kept under the same names.

## [7.7.1] - 2026-12-31

### Fixed
- Short messages and "Press back again to leave" sit above the buttons at the bottom. `kit.css` and `back.css` load after `styles.css`, so their own place won.

### Changed
- The shared kit is now 2.2.3. Short messages close with a tap or Escape, and can be read aloud.

### Saved data
- No change.

## [7.7.0] - 2026-12-31

### Added
- **Show one at a time**, on Home with two or more assigned chores. `oneSheet()` shows one, with I did it and Later. Later saves and sends nothing.
- A read aloud button for each assigned chore. It uses `Kit.speak()`, so only voices on the device.
- **Paste a list**, in the editor in `steps.js`. `Steps.split()` turns lines, numbers, tick boxes, sentences, semicolons or commas into steps, on the device. They go into the editor to check, and are saved with the form. The same file is in the other chore app.
- Saving while words are still in the paste box asks to make steps or not add them first.

### Saved data
- Nothing new is kept or sent, and the family's script doesn't change.

## [7.6.0] - 2026-12-31

### Added
- The phone's Back button, with `back.js`. It closes what's open, asks before something typed is lost, goes to the first screen, and needs a second press to leave from there.
- Feedback on every screen and pop-up, also when signing in. It opens on top of what's there, and can send another.
- An optional picture of the screen in feedback, with `snapshot.js`. It is covered except for the fixed words in `FIXED`.
- The screen and look in feedback, which can be unticked.

### Changed
- Moved to the shared kit 2.2.2. `olderKit` is gone from `scripts/app-facts.js`.
- Light or dark says System in place of Match my phone. Appearance is called Colors and text size, as in the kit.
- Help and `privacy.html` say what feedback sends, including the random number for the phone that it already sent.

### Saved data
- No change to what is stored or to what the family's script is asked. The script stays at version 9.

## [7.5.1] - 2026-12-31

### Fixed
- The shared pop-ups have their own title `id`, so screen readers say the right name.
- Words fit their buttons on a 320 pixel phone and with the largest words, also with wide letters.
- Before the first payment, Pay and Payments no longer stop partway with an error. The page kept the wrong title, and its buttons lost their names for screen readers.
- A very long word in a name, work, a step, a goal or a note wraps, and no longer makes the page wider.
- Headings that open are at least 44 pixels tall.

### Security
- Read aloud uses only voices stored on the device. Others send the words, which can include names and pay, to be read elsewhere. Without one, the button is hidden.

## [7.5.0] - 2026-12-30

### Changed
- Vote on ideas, under More: give a thumbs up or a thumbs down to ideas for the app. You have only a few thumbs up, so pick the ones you want most.
- The same screen shows what’s planned and what’s already here. The list can change every Sunday.
- Votes send your thumbs and a random number for your phone, so each phone counts once. No name or email.
- For developers: rules, automatic checks and tests. No file that people download changed for this.

## [7.4.0] - 2026-12-29

### Changed
- Under Feedback, choose Comment when it isn’t an idea, a problem or a question.

## [7.3.0] - 2026-12-26

### Changed
- Saving, approving, paying and signing in now show a message that stays until it’s finished, so an extra tap can’t do anything by mistake.
- It ends with a tick and what happened, such as Saved or Payment recorded.
- If the connection is slow, it says so and asks you to keep the app open.

## [7.2.0] - 2026-12-26

### Changed
- For the parent: When you pay, choose More than one way and enter each amount. The app checks that they add up.
- For the parent: It stays one payment. Pay stubs, reports and search show each part.
- For children: If you were paid in two ways, such as cash and a check, your payment shows how much of each.
- For children: You can say what you did with each part.

## [7.1.0] - 2026-12-26

### Changed
- For children: Some work has steps now. Tap Steps to see them, and check off each one as you go.
- For children: Your checks are saved, so you can stop and come back. You can still tap I did it if some aren’t checked.
- For the parent: Give each kind of work its own steps under Set up. Suggest steps fills in a starter list you can change.
- For the parent: Review shows which steps were done. Ask a question can send back just the steps to do again.

## [7.0.2] - 2026-12-26

### Changed
- More of our apps is now its own choice in the menu. It opens the list of all our apps.
- Credits is now called About this app. It still shows who made it.

## [7.0.1] - 2026-12-26

### Changed
- The read aloud button is now a letter A with sound waves, so it doesn’t look like a volume switch.

## [7.0.0] - 2026-12-26

### Changed
- For children: You can sign in with Google once your parent adds your address. Your code still works.
- For the parent: Sign in with Google. Add your own address and each child’s under More, Set up. Only people you list can get in.
- For the parent: Codes keep working until you turn them off, one person at a time.

## [6.1.0] - 2026-12-26

### Changed
- Search your work and payments by date, note or kind of work.
- Six color themes, including Fantastic, in light and dark. Four text sizes and high contrast.
- The speaker button reads the screen aloud.
- Give the app 1 to 5 stars and send ideas from the speech bubble at the top.
- For children: Payments and your app requests are under More. Your parent still sees and answers your requests.
- For the parent: Search covers every child. Set up is under More now.
- For the parent: If an update needs you to do something in Google, a card shows the steps when you open the app.
- Help has a search box, and shows the version at the top.
- If you don’t open the app for 30 days, it asks you to sign in again.

## [6.0.0] - 2026-12-25

### Changed
- For children: Send an idea or report a problem from Home, and see the answer in the app.
- For the parent: Children can send app requests. New ones show on Review, where you can answer them.
- When an update is ready, you see what it adds first. Update now, or choose Later.
- Help now has What’s new, and steps for putting the app on your phone.

## [5.0.0] - 2026-12-23

### Changed
- A quick walkthrough you can run anytime from Help.
- For the parent: A setup wizard for work, rates, children and the pay reminder.
- Dark mode that follows your phone, and better layouts for large text.

## [4.0.0] - 2026-12-23

### Changed
- A calendar that shows assigned, finished and paid work in different colors.
- Filters for the calendar and every list.
