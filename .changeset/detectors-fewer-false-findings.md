---
"@codeatlasdev/ui": patch
---

Three detectors report fewer false findings. `sibling-overlap` measures an inline element that wraps by its lines, so two `<code>` runs of one paragraph no longer "overlap". `status-as-action` compares a status only with a button within 64 px of it (`statusActionNearPx`), not with any button further down the same panel. `label-measure` reads a paragraph inside a step as running text, not as a label. The dev audit overlay draws no pill inside a frame whose parent page already shows one (a phone demo, a thumbnail), so the pill no longer sits over the parent's demo.
