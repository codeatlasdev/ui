---
"@codeatlasdev/ui": patch
---

`DocsShell` no longer logs `hydration_html_changed` on every page in development (#2162). The inline script that restores the sidebar scroll is printed differently by the server and the client bundle; it has already run by then, so the difference never mattered.
