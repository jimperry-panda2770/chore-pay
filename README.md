# Chore Pay setup

Allow about 20 minutes, on a computer. Your children don't need Google accounts.

- `google-sheet/` goes into your private Google Sheet. **Never upload this folder to GitHub.** `History.gs` holds private pay records.
- `website/` goes on GitHub Pages. It holds no names or pay.

## 1. Make the Google Sheet

1. Create a blank Google Sheet named **Chore Pay**. Keep it private and don't share it.
2. In **File > Settings**, check that the time zone is Eastern.
3. Open **Extensions > Apps Script**. Delete what is in `Code.gs` and paste in all of `google-sheet/Code.gs`.
4. Select **+** next to Files, choose **Script**, name it `History`, and paste in all of `google-sheet/History.gs`.
5. Save, then reload the Google Sheet tab. A **Chore Pay** menu appears after a few seconds.
6. Run the menu items in order:
   1. **Set up the sheet.** Google asks for permission the first time. Because you wrote this script for yourself, it may warn that the app isn't verified. Choose **Advanced**, then continue. If nothing happens after you allow it, run the item again.
   2. **Set my admin name and passcode.** Use at least 8 characters.
   3. **Import time card history.** Check that the totals it shows match your old time card.

## 2. Turn on the web address

1. In Apps Script, choose **Deploy > New deployment**, then the gear, then **Web app**.
2. Set **Execute as** to **Me** and **Who has access** to **Anyone**.
   "Anyone" lets phones without Google accounts reach the sign-in. No pay data is sent without a correct name and code.
3. Choose **Deploy** and copy the address ending in `/exec`.

## 3. Put the app on GitHub Pages

1. Open `website/config.js` and paste the address between the quotes.
2. Create a new repository, such as `chore-pay`, and upload the files **inside** `website/`.
3. In **Settings > Pages**, publish from the `main` branch. After a minute or two you get the app's address.

## 4. Set up the phones

1. Open the app's address in Chrome on your phone and sign in.
2. Go to **Set up**, edit the imported child's name if you like, and set a 6-digit code. Add any other children.
3. On each phone, open the address in Chrome, then choose **menu > Add to Home screen > Install**. Sign in once; it lasts 180 days.

## Already set up the first version?

1. In Apps Script, replace everything in `Code.gs` and `History` with the new files, and save.
2. Reload the Google Sheet. Run **Set up the sheet**, then **Import time card history**. Neither one changes what you've already entered. The import adds only what's missing.
3. Choose **Deploy > Manage deployments > Edit > New version > Deploy**. The address stays the same.
4. Upload `app.js`, `styles.css` and `sw.js` to GitHub. **Don't replace your `config.js`**; it holds your address.

## How it works

- **Hours:** Speech is 0.5 hours and Class is 1 hour. Change them under **Set up > Edit**. A change applies to new work only. Only you can enter different hours for a single entry.

- **Rates:** each rate has a start date. Work uses the rate for the day it was done, and approving it locks that amount in.
- **Paying:** pays the full approved balance. Entries still in review are not included.
- **Mistakes:** "Undo payment" puts the work back to approved and unpaid.
- **Lost phone or forgotten code:** set a new code. That signs out every phone using the old one.
- **Wrong codes:** five wrong tries lock that name for 15 minutes, and longer each time after that.
- **Admin passcode locked or forgotten:** set a new one from the Google Sheet menu.
- **Backup:** the Google Sheet is the record. **File > Make a copy** saves a backup.
- **Editing the Google Sheet by hand:** don't rename tabs or column headings, or change the ID columns.

## Changing the code later

- **Code.gs:** after saving, use **Deploy > Manage deployments > Edit > New version**. A brand-new deployment would change the address.
- **Website files:** upload the changed files to GitHub.
