---
"@codeatlasdev/ui": minor
---

Page asides fit a page that draws its own header, and wait for the content on a phone (#1831).

- `PageShell` takes a `header` snippet: the page's own header row (a one-line work-screen header, tabs, a toolbar) spans the page, so the `aside` starts under it, beside the first row of content. Before, a header rendered as the first child of the body sat beside the aside.
- `PageShell`, `AppForm`, `AppSettings` and `PageFrame` take `contentReady` (default `true`). While it is `false` and the aside is stacked under the content, the aside stays hidden, so it no longer shows first and is pushed down when the content lands. Side by side it shows at once.
- `AppSettings embedded` drops the nav's and the content's own padding: the nav items start on the page title's edge and the content's first row on the first nav item.
- `stickyOffset="0"`, the documented value inside the page's own scroller, now bounds a tall aside to the screen. A unitless `0` made the bound's `calc()` invalid, so the aside ran off the bottom.
- The four components share one set of aside props and one aside layout.
