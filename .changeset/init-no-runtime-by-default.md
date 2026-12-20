---
"@codeatlasdev/ui": patch
---

`codeatlas-ui init --write` adds no browser behaviour the app did not ask for (#1855). In SvelteKit, `<OverlayHistory />` goes into the root layout only when the app already imports a `Dialog`, `AlertDialog`, `Sheet`, `Drawer`, `MobilePane`, `CommandPalette`, `Lightbox` or `MasterDetail`; otherwise a note says how to mount it later. In Astro, init writes no client `<script>` into a layout: a static site ships no JavaScript of its own. The note at the end prints the script (`colorScheme.init()`, `bridgeOverlaysToHistory()`) for a page that switches the theme or opens an overlay. Both notes show only on a run that changes the layout, so a re-run stays quiet.
