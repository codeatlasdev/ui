---
"@codeatlasdev/ui": major
---

Focus modality in the core (#1229, part): the theme init script tracks the input modality on `<html data-ca-focus="pointer|keyboard">`, and after a pointer press a focus moved by script (a menu returning focus, a layer focusing a control) draws no ring, also in WebKit, which reports `:focus-visible` for every scripted focus. A key without a modifier brings the ring back; text fields always show it. `nativeFeel()` no longer sets `data-kbd`: target `data-ca-focus` instead.

Migration: v5-focus-modality
