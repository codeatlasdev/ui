---
"@codeatlasdev/ui": patch
---

`codeatlas-ui migrate` now also reads `.html` files, so the `html[data-kbd]` selectors in an app's own `app.html` show up next to those in its stylesheets (#1794). The `v5-focus-modality` note explains that the kit's theme script is the only writer of `data-ca-focus`: an app with its own pre-paint script (a desktop shell) must add the two listeners it gives (`pointerdown` sets `pointer`, `keydown` without Ctrl, Alt or Meta sets `keyboard`). Without them WebKit draws a ring where focus returns after a click.
