# codeSlayer privacy policy

Last updated: 25 December 2026

codeSlayer is a browser extension that turns coding problems into a game. It has no server, no account, no ads and no analytics. The developer never receives any of your data.

## What it handles, and why

- **Problems and results.** On LeetCode, Codeforces, AtCoder, CodeChef and CSES, it reads the problem's name, address and difficulty, and the judge's result for your submissions. This runs the fight and builds your collection. It does not read, store or send your code.
- **Your Codeforces username.** It is read from the Codeforces page you are on and sent only to Codeforces' own public API, to look up your recent results. It is not stored.
- **Typing in the site's code editor.** It counts key presses for the combo counter and sparks. Which keys you press is not recorded.
- **Pasting in the site's code editor.** If you take the "Purist" dare, it checks how long pasted text is. The text itself is not kept.
- **Game progress and settings.** This includes the problems you have opened or solved, with their names, addresses, times and number of tries, the numbers of recent submissions, along with XP, streaks, badges and your settings.

## Where it is kept

Everything is stored on your own device, in your browser's extension storage. Small notes such as the position of the monster card are kept in the site's own browser storage. If you use Export progress, a copy is saved to a file on your device, and only you decide where it goes. Nothing is synced, sold, or shared with the developer or anyone else.

## Network requests

- **Codeforces:** your recent results, the public contest list (to see whether a contest has finished), and the public problem list when you ask for a random problem.
- **LeetCode and CodeChef:** if you close or refresh a tab before its result arrives, it asks that site for the result of that submission the next time you visit.
- **CSES and AtCoder:** while you are on the site, it can load your own submission list or result pages there, to find results you did not wait for. CSES result pages also show the code you sent; codeSlayer takes only the result, the problem and the time from them.
- **GitHub:** only the version downloaded from GitHub does this. About twice a day it asks GitHub for the newest version number. No personal data is included, though GitHub sees your IP address, as any site you contact does. The Chrome Web Store version does not make this request.

## Limited use

The use of information received by codeSlayer complies with the Chrome Web Store User Data Policy, including the Limited Use requirements. Data is used only to run the game. It is never sold, used for advertising, used to judge creditworthiness, or read by people.

## Deleting your data

Removing the extension deletes your progress and settings, but not backup files you exported. To clear the small notes too, clear the site data for the coding sites in your browser.

## Changes and contact

Changes will be posted on this page with a new date. Questions: [open an issue](https://github.com/Pratham9157/codeSlayer/issues).
