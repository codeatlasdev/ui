---
"@codeatlasdev/ui": minor
---

`AppShellLayout navigation={SidebarNav}` (`SidebarNav` from the new subpath `@codeatlasdev/ui/shell/sidebar`, so the rail never bundles it): one column with every module as a group and its pages under it (a one-page module is a plain link, `NavSection`s keep their headings). It folds to the rail with its button or `[`, kept with `persistPanel`. `sidebarWidth` (264) sets its width; `sidebarSurface` lays the content beside it: `"inset"` (default, the content is its own raised sheet), `"flush"` or `"floating"`. Phones keep the mobile header and the bottom navigation.
