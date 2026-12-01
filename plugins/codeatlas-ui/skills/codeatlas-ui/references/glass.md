# Glass and frosted styles

`glass`, `frosted` and the `liquid` design recipe are opt-in values of `defaultStyle` / `<html data-style>` (as are `solid`, `flat`, `outlined`, `tonal`, `clay`, `neumorphic`, `chrome`). `Surface`/`Card` `material` is `auto` (follows the theme) unless you need one explicit `solid | frosted | glass | liquid` surface. These rules apply only when blur is used:

- **Never combine `will-change: transform` with `backdrop-filter`** on the same element or an ancestor: it kills the blur.
- Never put `backdrop-filter` in app or component CSS: a component sets `data-ca-blur="<role>"` (or is a `.ca-surface`) and `html[data-style]` drives the blur.
- Never put `isolation: isolate` on a parent of a blurred surface: it captures the isolated context, not the page behind.
