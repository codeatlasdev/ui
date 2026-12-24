---
"@codeatlasdev/ui": minor
---

New `navigationTransition(nav)` in `@codeatlasdev/ui/kit` for SvelteKit's `onNavigate`. The documented `viewTransition(() => nav.complete)` there froze the page: replace it with `navigationTransition(nav)`.
