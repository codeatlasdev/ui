---
"@codeatlasdev/ui": minor
---

New: `TimePlayer`, `MoodCheckin`, `TeamPulse`, `OrgChart`, `InstallEntry`, and `pointLayer` in `./map/points` with a keyboard list (#2552, #2569, #2500, #2571, #2829).

`OrgChart` searches with `getLabel`, moves cards with `onmove` (drag, button or `M`) and never fits below a readable zoom. `TeamPulse` also withholds the breakdown when one step holds every shared answer or every one except one: make your server withhold `counts` in the same cases. An install prompt fired before the app loaded is no longer lost.
