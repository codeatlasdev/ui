---
"@codeatlasdev/ui": patch
---

A fixed bar of the library (`BottomNav`, `MobileHeader`, `StickyActions`, `ConsentBanner`, `GlassAppBar`, `SiteHeader`) warns once in development when it is rendered inside an ancestor that makes a stacking context (`transform`, `filter`, `perspective`, `backdrop-filter`, `contain: paint|layout`, `view-transition-name`): its `z-index` then counts only inside that ancestor, and a fixed box elsewhere can paint over its labels (#1846). The warning names the ancestor and the property; production builds print nothing.
