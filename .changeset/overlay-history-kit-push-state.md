---
"@codeatlasdev/ui": patch
---

`<OverlayHistory />` (SvelteKit): opening or closing a Dialog, Sheet, Drawer, MobilePane, CommandPalette or Lightbox is no longer a navigation (#1822, #1844). The bridge pushed its history entry with `goto(url, { shallow: true })`. Kit 2 has no `shallow` option, so each layer was a real navigation to the same URL: loaders that read the URL re-ran, and Kit reset focus to `<body>` when the layer opened and again after Escape. Kit 3 ran the navigation hooks (`beforeNavigate`, `onNavigate`, `afterNavigate`, `navigating`) for every layer and counted it as an in-app page for `back()`. The entry now goes through `pushState`, which runs none of them on either version. Focus lands in the dialog and goes back to its trigger. A link inside a layer now navigates in about 80 ms on Kit 3 (it took 1.6 s). Kit 3 prints `push_state_deprecated` once in dev.

`useUrlState`: `values` keeps the same object until one of the schema's params changes, so an `$effect` that reads `url.values.stage` no longer re-runs after a navigation that leaves `stage` alone (an overlay entry, another owner's param).
