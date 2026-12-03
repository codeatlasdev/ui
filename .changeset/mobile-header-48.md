---
"@codeatlasdev/ui": patch
---

The mobile header (`AppShellLayout`, `MobilePane`, `LargeTitleHeader`) is one 48px row again when its title fits. Since the title learned to wrap (#1646) the row padding made every header 52px; the vertical air is now the title's own, so only a wrapped title grows the bar.
