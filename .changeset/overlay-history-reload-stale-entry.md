---
"@codeatlasdev/ui": patch
---

Overlay history: reloading with a Dialog or Sheet open no longer leaves a dead entry in SvelteKit (#1792). After the reload no layer is open, and Back should go to the previous page in one press. With `<OverlayHistory />` it took two presses: the first only left the overlay entry. Kit empties `page.state` on a reload and rewrites the entry's `history.state` on start, so the bridge could not tell that it stood on one of its own entries. The bridge now marks every entry it adds by its Navigation API key, in the tab's session storage, which a reload keeps whatever the router does. Without the Navigation API it marks `history.state`, as before. `OverlayHistoryAdapter.isStaleEntry` is now optional: an adapter only needs `push`.
