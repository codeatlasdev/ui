---
"@codeatlasdev/ui": minor
---

Mobile navigation, all additive. `AppShellLayout` takes `bottomNavTabs` (the modules that are tabs, in order; the rest go to More) and `bottomNavGroups` (link rows under group titles in `NavMoreSheet`: `aria-current` on the current route, external rows in a new tab, 56px rows with a badge and a chevron); `NavMoreSheet` and a custom `moreSheet` now receive every module, the `close` function, `onNavigate` and `activeHref`. `BottomNav` accepts route `destinations` (links, active by route prefix with `activeHref`, `99+` badge, `onPreload` on `pointerdown`). New `AccountMenu`: avatar, name, email, your items, a Light / Dark / System theme picker and Sign out with `confirmSignOut`; a dropdown from 900px and a sheet below (#1174, #1175, #1238, #1239, #1178).
