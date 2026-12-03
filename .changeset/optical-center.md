---
"@codeatlasdev/ui": minor
---

Golden rule: a control's label is centered on its capitals, in any font. `Button`, `TabsTrigger`, `SegmentedControl`, `ToggleGroup` and `Badge` trim the label's line box to the cap height and the baseline (`text-box: trim-both cap alphabetic`, with the same leading given back on both sides, so a control still grows with 200% text), so a face with a low or high baseline no longer puts the label 1 to 3 px off center. The label now sits in its own element (`.ca-btn__label`, `.ca-tabs-trigger__label`, `.ca-badge__label`). New detector and rule `optical-center`: a one-line control label more than 1 px off its control's middle.
