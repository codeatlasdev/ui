---
"@codeatlasdev/ui": minor
---

AppShellLayout: `navigation="top"` replaces the rail and panel with the opt-in `TopNav` bar in `header` (modules measured on a hidden copy, `primary` and `moreOnly` decide who goes to More, the current module never does, `--ca-shell-inset-top` is the bar height) (#736). New opt-in `ActionBar` fits tools to the mobile header or the top bar and sends the rest to a "More actions" menu (#736). `railTooltip={RailTooltip}` gives every rail icon a styled tooltip with the full label, `NavModule.description` and `shortcut` (#1168). `context` slot with the opt-in `ShellContext` at the top of the panel and as the mobile title, with an elevated warning band (#1462). `LargeTitleHeader` for `mobileHeader`: the bar gains a hairline and the chrome blur layer while the page scrolls, and the `<h1>` title arrives in the bar (`--ca-title-progress`) (#1107). New "Admin list" recipe page.
