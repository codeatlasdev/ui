---
"@codeatlasdev/ui": patch
---

A semantic fill a theme sets (`colors.*.error`, `success`, `warning`, `info`) gets the label that holds WCAG AA when white and ink both miss the APCA target (#1478). A light pink error fill took white at 2.6:1.

`toast.show`, `success`, `error`, `warning`, `info`, `remove`, `pause` and `resume` no longer make a calling `$effect` depend on the toast list (#1478). With svelte 5.59 a toast raised in an effect and removed by its cleanup looped (`effect_update_depth_exceeded`) and froze the page.
