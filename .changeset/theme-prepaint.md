---
"@codeatlasdev/ui": minor
---

A theme can add its own pre-paint work to the kit's init script (#1795). `prepaint: { attributes, classes, script }` sets attributes and classes on `<html>` and runs a script (with `html` in scope; a throw is caught) in the same pass as the scheme, preset and focus tracking, before the first frame. A desktop shell no longer needs its own copy of the script for window chrome, platform classes or a forced `data-style`, and no longer misses each change the kit makes to it. A theme without `prepaint` gets the same script, byte for byte. The type is `Prepaint`, exported next to `ThemeOptions`.
