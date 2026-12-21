---
"@codeatlasdev/ui": minor
---

The audits accept a region that is blank by nature (#1797). An element with `data-ca-surface` (an empty editor, a quiet terminal, a canvas with nothing on it) counts as content in the three measures of empty space: `empty-band` of `detect`, R2 (`dead-area`) of `auditAlive` and the empty bands of `auditLayout({ composition: true })`. A desktop workspace no longer fails them for the panes it leaves blank on purpose.
