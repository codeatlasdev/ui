---
"@codeatlasdev/ui": patch
---

The detectors measure the text a person sees: a label for screen readers inside a control or a counter (`ca-sr-only`, clipped to 1px) no longer makes `gutter`, `label-measure` or `control-wrap` report text past the edge of the phone. A visible label at the edge is still reported.
