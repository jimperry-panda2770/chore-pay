'use strict';
/* What is different about Chore Pay, so the shared checks fit it. Each line is a decision, with its reason.
   Changing one changes what the checks allow, so say why in the pull request. */
module.exports = {
  // Every outside address the app may contact. It must match the policy in index.html exactly.
  // The family's own Apps Script, feedback and voting all answer from the two script addresses. The last one is Google's sign-in.
  hosts: ['https://script.google.com', 'https://script.googleusercontent.com', 'https://accounts.google.com'],
  // Where code may come from: the app itself, and Google's sign-in button.
  scripts: ["'self'", 'https://accounts.google.com/gsi/client'],
  // Google's sign-in button sets its own styles in the page. Scripts are still never allowed inline.
  inlineStyles: true,
  // The app's own looks are all in its style files.
  pageStyles: false,
  // The app is only for one family. It asks search engines to stay away, so it has no words or picture for sharing.
  familyOnly: true,
  // Everything the page uses is kept on the phone. privacy.html isn't, because only Google's sign-in links to it.
  notOffline: [],
  // iPhones get the 192 icon, because there is no 180 one. They scale it themselves, and iPhones aren't supported.
  touchIcon: '192x192',
  // sw.js names its copies chore-pay-v7.5.0, and removes only ones that start like this.
  prefix: 'chore-pay-',
  // Copies this old had no Update now button, so sw.js replaces them right away. Every newer one waits for a yes.
  noWait: ['chore-pay-v1', 'chore-pay-v2'],
  // The family's script, and files that could hold their records. The repository is public, so they may never be in it.
  never: /\.(gs|csv|tsv|xlsx?|ods)$/i,
  // Nobody else's code is in the app.
  others: [],
  // Notes this old were written before each version had a main line.
  noMainUpTo: '6.0.0',
  // kit.js and kit.css are the older kit, with sign-in, tasks for the admin and Appearance added here. So they aren't compared with PWA-Template's.
  // Take this line out when the app moves to the shared kit. The check fails until then if kit.js is the new one.
  olderKit: true
};
