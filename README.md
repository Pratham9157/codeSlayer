# codeSlayer

**Turn coding problems into monster fights.** Every problem on LeetCode, Codeforces, AtCoder, CodeChef and CSES hatches its own gruesome pixel monster. Solve the problem to slay it, collect it, and win weapons.

### [⬇ Download codeSlayer.zip](https://github.com/Pratham9157/codeSlayer/releases/latest/download/codeSlayer.zip)

![A monster beside a CSES problem, with three dares to choose from](docs/fight.png)

![The Midnight Katana cutting a monster in two in the AtCoder graveyard](docs/scene.png)

| Slay it | Collect it |
| --- | --- |
| ![Victory window with XP and a weapon drop](docs/victory.png) | ![Popup showing the monster collection](docs/monsters.png) |

## What it does

- **Five sites, one collection.** XP, weapons and streaks carry over between all of them.
- **Counts results you didn't wait for.** Leave the page or close the tab while the judge is still working, and the result is picked up the next time you're on that site, for up to a week.
- **Works with your editor.** Solutions sent from VS Code with [CPH](https://github.com/agrawal-d/cph) and its CPH Submit add-on count on CSES and Codeforces.
- **A fight scene for every kill.** Your weapon kills the way its algorithm works: the Binary Blade keeps halving, the Backtrack Axe misses and comes back, the Recursion Staff folds the monster into itself. Each weapon has its own element, from fire and lightning to ones and zeros. All 16 creature types fight back, and each site has its own arena.
- **A different sound for every moment:** a mocking laugh for a wrong answer, breaking glass for a lost dare, and its own score for each weapon's kill.
- **Finds your next problem.** The popup's Hunt tab opens a random LeetCode, CSES or Codeforces problem at the difficulty you pick.
- **Stays out of the way.** Drag the monster anywhere or minimise it. It switches itself off during live contests.

See what changed in each version on the [releases page](https://github.com/Pratham9157/codeSlayer/releases).

## Install

Works in Chrome, and should work in Edge, Brave and other Chromium browsers (version 111 or newer).

1. [Download codeSlayer.zip](https://github.com/Pratham9157/codeSlayer/releases/latest/download/codeSlayer.zip) and unzip it somewhere permanent. The browser runs the extension from that folder, so don't delete it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped `codeSlayer` folder, the one with `manifest.json` inside.
4. Open any problem. Refresh the tab if it was already open.

**To update:** from version 1.2.1, codeSlayer tells you when a new version is out, with a NEW badge on its icon. Download the new zip, replace the files in the same folder, then click the reload icon on codeSlayer in `chrome://extensions` and refresh your open problem tabs. Keeping the same folder keeps your progress.

## Keeping your progress

Disabling codeSlayer keeps your progress. **Removing it deletes everything.** To keep a copy, or to move to another browser or to the Chrome Web Store version, open the popup's Settings tab and use **Export progress**, then **Import progress** in the new place. Importing replaces the progress already there. Edited or damaged files are refused.

## Rules

Monsters bleed more as their health drops. You can turn blood off in the settings.

Fight scenes last about four seconds, whatever the difficulty. Click or press Esc to skip one, or turn them off in the settings. They stay off if your system is set to reduce motion.

Turn your volume down before your first kill. The slider is in the settings too.

- Every problem always hatches the same monster: one of 16 creature types with its own face, markings and colours. Each type has a signature feature, like the bat's giant fangs or the mushroom's rotten nose, and a power that changes the fight. About 1 in 12 is shiny (×1.5 XP).
- A failed submission costs a heart. On LeetCode and CSES its health shows the share of tests still failing.
- Lose all your hearts (usually three misses): it heals and gets angry (×0.75 XP). Compile errors are free.
- Accepted: it joins your collection. Solving it again usually pays 20%.
- **Dares** are optional challenges that multiply XP.
- **Don't leave it hungry.** Three hours after you started, or after your last submission, the timer stops, any dare is lost and the monster eats you. It warns you 15 minutes before.
- **Wounds:** once eaten, you get no dares and ×0.75 XP until you finish two small healing tasks. Slaying the monster that ate you heals you at once.
- **Opened by mistake?** Close the problem within 30 seconds and it never happened.
- **Contests:** on a live contest page codeSlayer switches itself off: no monster, no sounds, nothing added to the page. On LeetCode and CodeChef it stays off on all contest pages, and those submissions are not counted. Codeforces and AtCoder results count once the contest is over and you open the site again (on AtCoder, that problem or your submissions page), for up to a week.
- **Weapons** drop from new kills. Each of the 11 has its own look, element and finishing move, and gives bonus XP in its own situation.
- **Companions** are slain monsters you bring along. Their bonus grows from ×1.05 to ×1.20.
- **Bounties** are three small goals that change every day.
- **Badges**, ranks and typing sparks reward the long run. Daily solves build a streak bonus, up to ×1.30.

## Privacy

Progress stays in your browser (`chrome.storage.local`). The extension has no server and never saves or sends your code. It makes three kinds of requests: to LeetCode, CodeChef, CSES or AtCoder, for the result of a submission you did not wait for, to Codeforces' public API, for your recent verdicts, contest status and random problems, and to GitHub twice a day, to check for a new version. None of them include your progress. Full details are in the [privacy policy](PRIVACY.md).

## Files

- `src/core.js`: fights, XP, dares, being eaten, taunts.
- `src/monsters.js`: the 16 creature types, their looks and their powers.
- `src/loot.js`: weapons, companions, bounties, healing, badges, ranks.
- `src/cses.js`: CSES difficulty groups.
- `src/sites.js`: how each site's problem and verdict are read.
- `src/store.js`, `src/lock.js`: saving progress, one tab at a time.
- `src/backup.js`: exporting and importing progress.
- `src/background.js`: checks for new versions.
- `src/hook.js`: spots LeetCode and CodeChef verdicts in the page's own traffic.
- `src/scenes.js`, `src/arenas.js`: the fight scenes and the places they happen in.
- `src/fx.js`, `src/content.js`: sounds, sparks and the on-page widget.
- `popup/`: the extension's popup.

There is no build step: load the repo folder itself as the unpacked extension.

## Contributing

Ideas and bug reports are welcome in [Issues](https://github.com/Pratham9157/codeSlayer/issues). If a result is not picked up, include the site, what its result page says, and how you submitted (on the site, or with a tool like CPH).

## License

Released under the [MIT License](LICENSE). codeSlayer is not affiliated with any of the sites it works on.
