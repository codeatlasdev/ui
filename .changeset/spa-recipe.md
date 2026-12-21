---
"@codeatlasdev/ui": patch
---

A recipe for an app without SvelteKit (closes #1885): `get_recipe("spa")` (MCP) and the docs page "SPA recipe" give a complete plain Vite app with one router. In it, `setRouter` and `interceptLinks` keep every link in the app, `RouteProgress` shows the bar and `RouteChange` restores the scroll, moves focus and announces each page.
