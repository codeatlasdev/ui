---
"@codeatlasdev/ui": minor
---

App shell and navigation, for a top-bar app with a grouped menu:

- `hotkeys` binds key sequences: `registerHotkey({ keys: "g i", … })` (the second key within a second; a bare modifier in between is ignored). `formatShortcut("g i")` reads "G then I" and `ShortcutsDialog` lists them.
- `BottomNav` lights the pressed tab at once (until the route changes, or the press turns into a scroll) and calls `onPreload` for module tabs too, with their first route. `AppShellLayout` takes `onPreload`.
- `AppShellLayout bottomNav={false}` hides the bottom bar and the space it reserves, for a pushed screen: `bottomNav={!routes.showsBack(pathname)}`.
- `RouteHeader` takes `media`: a photo or avatar between Back and the title.
- `NavMoreRow` takes `description` (a second line, the row's description) and `NavMoreGroup` takes `sections` (titled sub-lists).
- `NavigationMenuItem` and `NavigationMenuLink` take `badgeTone` and `badgeLabel`; `NavigationMenu labels="current"` shows the text of the current group only (the others keep it as their accessible name).
