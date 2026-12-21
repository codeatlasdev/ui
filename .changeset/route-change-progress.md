---
"@codeatlasdev/ui": minor
---

`RouteChange` and `RouteProgress` bring SvelteKit's navigation behavior to any router, from the main entry (part of #1885). `<RouteChange pathname={…} />`: on each path change after the first it scrolls to the `#hash`, to the top, or back to where the page was left on Back or Forward. It also moves focus to `#main` and announces the new title. `<RouteProgress pending={…} />` is the `NavigationProgress` bar with the pending state passed in, and `NavigationProgress` in `/kit` is now that bar driven by SvelteKit's `navigating` (same props, same classes).
