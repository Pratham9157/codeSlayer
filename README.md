# codeSlayer

A Chrome extension that turns coding problems into monster fights. Works on LeetCode, Codeforces, AtCoder, CodeChef and CSES.

## Install

1. Download or clone this repo.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose this folder.
4. Open a problem. After changing any code, reload the extension there and refresh the page.

## Rules

- Every problem always hatches the same monster. About 1 in 12 is shiny (×1.5 XP).
- A failed submission costs a heart. On LeetCode and CSES its health shows the share of tests still failing.
- Three misses: it heals and gets angry (×0.75 XP). Compile errors are free.
- Accepted: it joins your collection. Solving it again pays 20%.
- **Dares** are optional challenges that multiply XP.
- **Weapons** drop from new kills. Each one gives bonus XP in its own situation.
- **Companions** are slain monsters you bring along. Their bonus grows from ×1.05 to ×1.20.
- **Bounties** are three small goals that change every day.
- **Badges**, ranks and typing sparks reward the long run. Daily solves build a streak bonus, up to ×1.30.

## Privacy

Progress stays in your browser (`chrome.storage.local`). The extension has no server and never reads or sends your code. Its only requests go to Codeforces' public API, for your recent verdicts and random problems.

## Files

- `src/core.js`: fights, XP, dares, taunts, monster art.
- `src/loot.js`: weapons, companions, bounties, badges, ranks.
- `src/cses.js`: CSES difficulty groups.
- `src/sites.js`: how each site's problem and verdict are read.
- `src/hook.js`: spots LeetCode and CodeChef verdicts in the page's own traffic.
- `src/fx.js`, `src/content.js`: effects and the on-page widget.
- `popup/`: the extension's popup.

Run the rule tests with `node --test tests/`.
