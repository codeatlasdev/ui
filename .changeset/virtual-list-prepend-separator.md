---
"@codeatlasdev/ui": patch
---

`VirtualList` with `separated`: loading older rows no longer moves what the reader sees when the previous first row loses its separator (#1833). The new rows end its group, so that row's text moved up by the separator's height (about 39 px at a 15 px root), and once the new rows were measured the list could re-anchor on one of them and move by its height estimate. The old first row's cached height now follows the separator at once, and the row being read stays anchored until the new rows are measured.
