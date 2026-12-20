---
"@codeatlasdev/ui": patch
---

`DocsShell`: the sidebar, the article and the "On this page" rail start their first line at the same height (#1790). The rail no longer adds its own 24px above the shell's `--ca-docs-main-pt`, and a `DocsNav` whose first group has no label pulls its first link up to its top edge, as a label already sat.
