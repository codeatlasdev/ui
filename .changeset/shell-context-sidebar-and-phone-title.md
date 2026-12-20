---
"@codeatlasdev/ui": patch
---

`AppShellLayout`'s `context` now shows with `navigation={SidebarNav}` (first under the brand; its mark, or its chevron, while collapsed), and on phones it sits at the end of the mobile header instead of replacing the title: the page stays the title, where before every screen read the workspace name because the page `<h1>` is hidden under 900px. `SidebarNavProps` gains `context`.
