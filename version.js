// The one place to set the version. For every update, raise "version" and add a note at the top of the list.
// People see the newest notes when an update is ready, and the whole list under Help > What's new.
// "main" is the one line people see first when an update is ready.
// A note can be plain text for everyone, or { admin: '...' } or { child: '...' } for just one kind of user.
self.APP = {
  id: 'chore-pay',
  name: 'Chore Pay',
  version: '7.7.2',
  url: 'https://jimperry-panda2770.github.io/chore-pay/',
  // The address that receives feedback. It adds feedback and votes, and gives back only the ideas chosen for the voting list.
  inbox: 'https://script.google.com/macros/s/AKfycbxWFeZYZ_jLXmRfDBljal0DpfrA0Yle0DkfC4VlBH9cVe7kCep90bylw1IdiAhgvQhCvg/exec',
  // The page that lists our public apps. The menu and About this app link to it.
  more: 'https://jimperry-panda2770.github.io/app-list/',
  thanks: 'Read aloud icon by Microsoft, from Fluent System Icons.',
  // Settings for the shared kit. The app uses data-do for its own buttons, so the kit uses data-k. It needs a signal.
  buttons: 'k',
  offline: false,
  looks: { green: 'Green', ocean: 'Ocean', sunset: 'Sunset', grape: 'Grape', graphite: 'Graphite', fantastic: 'Fantastic' },
  fixed: 'Only for you, on this phone. Pay stubs and reports always print in plain black and white.',
  // Things an update needs the admin to do in Google. The admin sees them when the app opens. Never put names or private addresses here.
  // Example: { id: 'google-sign-in', title: 'Add Google addresses', url: 'https://script.google.com/home', open: 'Open Apps Script', steps: ['First step.', 'Second step.'] }
  tasks: [
    { id: 'steps-7.1', title: 'Add steps to your kinds of work', go: 'gosetup', open: 'Open Set up', steps: ['Under Work and rates, tap Edit beside a kind of work, such as Speech or Class.', 'Tap Steps, then Suggest steps.', 'Change anything you like, then tap Save changes.'] },
    { id: 'google-7', title: 'Set up Google sign-in', go: 'gosetup', open: 'Open Set up', steps: ['Under Your sign-in, tap Edit and add your Google address. Then sign out, and sign in with Google once.', 'Under Children, tap Edit beside each child and add their Google address.', 'If a child\u2019s account is managed by a parent, Google may ask you to approve the first time.', 'When Google works for someone, you can untick their code. Codes keep working until you do.'] },
    { id: 'reinstall-6.1', title: 'Put Chore Pay on each phone again', steps: ['Until now, phones could mix up Chore Pay and Print List. This gives Chore Pay its own place.', 'On each phone, remove the Chore Pay icon. If it asks about deleting data, leave that unticked.', 'Open Chore Pay in Chrome, then use More, Put it on your phone.'] }
  ],
  notes: [
    { version: '7.7.2', date: 'January 1, 2027', main: 'A clearer walkthrough for parents and children.', items: [
      'Show me around has one step on each screen. Back and Next always stay in the same place, and an X closes it.',
      'You can have each step read aloud, and send feedback from any step.'
    ] },
    { version: '7.7.1', date: 'December 31, 2026', main: 'Short messages no longer cover the buttons at the bottom.', items: [
      'Messages such as Saved now sit above the buttons at the bottom of the screen.',
      'Tap a short message to close it, or have it read aloud.'
    ] },
    { version: '7.7.0', date: 'December 31, 2026', main: 'See one chore at a time, hear just one, and paste a list of steps.', items: [
      'For children: Show one at a time, on Home, gives you one big chore. Tap I did it, or Later for the next one. Later never skips a chore.',
      'For children: the letter A with sound waves beside a chore reads just that chore and its steps.',
      'For the parent: Paste a list turns a list or a few sentences into steps. It’s under Steps when you add or edit a kind of work. Look them over, then save.'
    ] },
    { version: '7.6.0', date: 'December 31, 2026', main: 'Your phone’s Back button works, and Feedback is on every screen.', items: [
      'Your phone’s Back button closes what’s open, or goes back to the first screen. There, press it twice to leave the app.',
      'If you typed something, Back asks before it’s lost.',
      'Feedback is on every screen and pop-up, also when signing in. You can send another without starting over.',
      'Feedback can include a picture of the screen. It goes only if you tick its box, and tapping it shows all of it first. Names, work and pay are covered.',
      'Feedback can say which screen and look you were using. You see it first, and can untick it.',
      'Appearance is now called Colors and text size. Light or dark has the choices System, Light and Dark. System matches your phone, as before.'
    ] },
    { version: '7.5.1', date: 'December 31, 2026', main: 'Large words fit better, and read aloud stays on your phone.', items: [
      'Read aloud now uses only a voice that is stored on your phone, so names and pay are never sent away to be read. If your phone has no such voice, the button doesn’t show.',
      'With large words or on a small phone, buttons, themes and the row at the bottom fit. Very long words no longer make the page wider than the screen.',
      'Pay and Payments work in full before the first payment is recorded.',
      'Screen readers say the right name for More, Help, Feedback and Appearance.'
    ] },
    { version: '7.5.0', date: 'December 30, 2026', main: 'Vote on what comes next.', items: [
      'Vote on ideas, under More: give a thumbs up or a thumbs down to ideas for the app. You have only a few thumbs up, so pick the ones you want most.',
      'The same screen shows what’s planned and what’s already here. The list can change every Sunday.',
      'Votes send your thumbs and a random number for your phone, so each phone counts once. No name or email.'
    ] },
    { version: '7.4.0', date: 'December 29, 2026', main: 'Feedback has a plain Comment choice.', items: [
      'Under Feedback, choose Comment when it isn’t an idea, a problem or a question.'
    ] },
    { version: '7.3.0', date: 'December 26, 2026', main: 'A clear message shows until everything is saved.', items: [
      'Saving, approving, paying and signing in now show a message that stays until it’s finished, so an extra tap can’t do anything by mistake.',
      'It ends with a tick and what happened, such as Saved or Payment recorded.',
      'If the connection is slow, it says so and asks you to keep the app open.'
    ] },
    { version: '7.2.0', date: 'December 26, 2026', main: 'One payment can be part cash and part check.', items: [
      { admin: 'When you pay, choose More than one way and enter each amount. The app checks that they add up.' },
      { admin: 'It stays one payment. Pay stubs, reports and search show each part.' },
      { child: 'If you were paid in two ways, such as cash and a check, your payment shows how much of each.' },
      { child: 'You can say what you did with each part.' }
    ] },
    { version: '7.1.0', date: 'December 26, 2026', main: 'Work can have steps to check off.', items: [
      { child: 'Some work has steps now. Tap Steps to see them, and check off each one as you go.' },
      { child: 'Your checks are saved, so you can stop and come back. You can still tap I did it if some aren\u2019t checked.' },
      { admin: 'Give each kind of work its own steps under Set up. Suggest steps fills in a starter list you can change.' },
      { admin: 'Review shows which steps were done. Ask a question can send back just the steps to do again.' }
    ] },
    { version: '7.0.2', date: 'December 26, 2026', main: 'Our other apps are easier to find.', items: [
      'More of our apps is now its own choice in the menu. It opens the list of all our apps.',
      'Credits is now called About this app. It still shows who made it.'
    ] },
    { version: '7.0.1', date: 'December 26, 2026', main: 'A clearer read aloud button.', items: [
      'The read aloud button is now a letter A with sound waves, so it doesn\u2019t look like a volume switch.'
    ] },
    { version: '7.0.0', date: 'December 26, 2026', main: 'Sign in with Google.', items: [
      { child: 'You can sign in with Google once your parent adds your address. Your code still works.' },
      { admin: 'Sign in with Google. Add your own address and each child\u2019s under More, Set up. Only people you list can get in.' },
      { admin: 'Codes keep working until you turn them off, one person at a time.' }
    ] },
    { version: '6.1.0', date: 'December 26, 2026', main: 'Star ratings, search, color themes and read aloud.', items: [
      'Search your work and payments by date, note or kind of work.',
      'Six color themes, including Fantastic, in light and dark. Four text sizes and high contrast.',
      'The speaker button reads the screen aloud.',
      'Give the app 1 to 5 stars and send ideas from the speech bubble at the top.',
      { child: 'Payments and your app requests are under More. Your parent still sees and answers your requests.' },
      { admin: 'Search covers every child. Set up is under More now.' },
      { admin: 'If an update needs you to do something in Google, a card shows the steps when you open the app.' },
      'Help has a search box, and shows the version at the top.',
      'If you don\u2019t open the app for 30 days, it asks you to sign in again.'
    ] },
    { version: '6.0.0', date: 'December 25, 2026', items: [
      { child: 'Send an idea or report a problem from Home, and see the answer in the app.' },
      { admin: 'Children can send app requests. New ones show on Review, where you can answer them.' },
      'When an update is ready, you see what it adds first. Update now, or choose Later.',
      'Help now has What\u2019s new, and steps for putting the app on your phone.'
    ] },
    { version: '5.0.0', date: 'December 23, 2026', items: [
      'A quick walkthrough you can run anytime from Help.',
      { admin: 'A setup wizard for work, rates, children and the pay reminder.' },
      'Dark mode that follows your phone, and better layouts for large text.'
    ] },
    { version: '4.0.0', date: 'December 23, 2026', items: [
      'A calendar that shows assigned, finished and paid work in different colors.',
      'Filters for the calendar and every list.'
    ] }
  ]
};
