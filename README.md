# Chore Pay

A family app for tracking chores and pay. Children log their work on their own phones, a parent reviews and pays it, and everyone sees the same record.

**App:** https://jimperry-panda2770.github.io/chore-pay/

It needs a name and code to sign in. Names, codes and pay records are kept in the family's private Google Sheet, never in this repository. The app only records payments. It doesn't connect to a bank.

## What it does

- **Children:** add work, check off steps, see one chore at a time, hear a chore read aloud, mark assigned work done, see their calendar and payments, set savings goals, and send app requests.
- **Parent:** review work, assign it ahead of time, set rates and steps, record payments, run reports, and answer app requests.
- **Everyone:** search, searchable help, a walkthrough, star ratings, update messages, six themes, four text sizes, read aloud and screen reader support.

## Changing the app

`main` is what the family uses, so nothing goes there directly. Each change gets its own branch and pull request, and merging publishes it.

1. When a file people download changes, raise the version in `version.js` and `CHANGELOG.md`, and say what changed. Otherwise phones keep the old copy and see no message.
2. If the update needs a new `Code.gs`, deploy that first. See "Updating the script" below.
3. Run `npm ci`, then `npm run checks` for the quick checks, or `npm test` for everything. [docs/testing.md](docs/testing.md) explains them, and [docs/how-it-works.md](docs/how-it-works.md) says what is saved and what is sent.
4. Open a pull request. Start its title with the version, such as `v7.6.0: Add weekly totals`.
5. After it is merged, people see "Update ready" with your notes. It installs when they tap **Update now**.

**Never replace `config.js` when updating.** It holds this family's web app address.

## Files

| File | What it is |
| --- | --- |
| `index.html`, `app.js`, `styles.css` | The app |
| `version.js` | Version number, what's-new notes and any steps for the admin |
| `steps.js` | Steps for work: the starter lists, the editor and the checklist. The same file is in Family Chore Assignments |
| `google.js` | Google's sign-in button |
| `privacy.html` | The privacy page that Google sign-in links to |
| `kit.js`, `kit.css` | The shared kit, the same in every app: feedback, updates, Help, themes, read aloud. Never edited here |
| `working.js`, `back.js`, `snapshot.js` and their styles | Also the shared kit: messages while something is being saved, the phone's Back button, and the covered picture for feedback |
| `vote.js`, `vote.css` | Vote on ideas. The list comes from the App Feedback script. The same in every app that has it |
| `sw.js` | Fast opening and updates |
| `config.js` | The address of the Google Apps Script web app |
| `manifest.webmanifest`, `icon-*.png` | Home screen name and icon |
| `CLAUDE.md`, `CHANGELOG.md`, `.claude/`, `.github/`, `docs/`, `scripts/`, `tests/` | Rules, checks, tests and guides. Never downloaded by people |

The Google script, `Code.gs`, is kept in the Google Sheet and is not in this repository. **Never upload names, pay records or a history import file here.** Deleted files stay visible in a public repository's history.

## First-time setup

### 1. Google Sheet

1. Create a blank Google Sheet named **Chore Pay** and keep it private. In **File > Settings**, set your time zone.
2. Open **Extensions > Apps Script**. Replace everything in `Code.gs` with the Chore Pay script, then save.
3. In the toolbar, choose **onOpen** from the list of functions and click **Run**. Approve the permissions Google asks for. Google may warn that the app isn't verified, because it is your own private script. Choose **Advanced**, then continue.
4. Go back to the Google Sheet. In the **Chore Pay** menu, run **1. Set up the sheet**, then **2. Set my admin name and passcode**. Step 3 is only for importing an old time card, and is not needed.

### 2. Web address

1. In Apps Script, choose **Deploy > New deployment**, then the gear, then **Web app**.
2. Set **Execute as** to **Me** and **Who has access** to **Anyone**. This lets phones reach the sign-in. No names or pay are sent without a correct name and code.
3. Click **Deploy** and copy the address ending in `/exec`. Opened in a browser, it should say "Chore Pay is running."
4. Put that address in `config.js`, between the quotes.

### 3. Website

In this repository, open **Settings > Pages**. Choose **Deploy from a branch**, the **main** branch and the **/ (root)** folder, then **Save**.

### 4. Phones

1. Open the app and sign in with the admin name and passcode. The setup wizard covers work, rates, children and reminders.
2. On each phone, open the app's address and tap **Put this app on your phone** for the steps. Each child signs in with their name and 6-digit code.

## Updating the script

1. In Apps Script, replace everything in `Code.gs` and save.
2. Choose **Deploy > Manage deployments**, click the pencil, choose **New version**, then **Deploy**. Don't use **New deployment**, because that changes the address.

New tabs and columns are added to the Google Sheet the first time a phone connects.

## Good to know

- **Rates** have a start date. Approving work locks in its rate.
- **Lost phone or forgotten code:** set a new code. That signs out every phone using the old one.
- **Wrong codes:** five wrong tries lock that name for 15 minutes, and longer each time after that.
- **Forgotten admin passcode:** set a new one from the **Chore Pay** menu in the Google Sheet.
- **Backup:** in the Google Sheet, choose **File > Make a copy**.
- **Editing the Google Sheet by hand:** don't rename tabs, move columns, change headings or edit the ID columns.
