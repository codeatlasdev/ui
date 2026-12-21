---
"@codeatlasdev/ui": minor
---

Canvas fit cap (#1835): a fit no longer zooms past 100% by default, so a three-block flow is no longer shown at `maxZoom` (4×). This applies to the first view, the fit button of `Controls` and `fit()`; the person can still zoom in up to `maxZoom`. The cap is the new `fitMaxZoom` prop (default `1`). `fit(rect, { maxZoom })` overrides it for one call, and a call's `minZoom` wins over the cap.
