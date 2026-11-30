---
"@codeatlasdev/ui": minor
---

Theming from an existing design system (#677). `defineTheme({ aliases })` maps your own variables onto the kit (`{ "--ca-brand-main": "var(--acme-primary)" }`) in one block on `:root, [data-preset], [data-theme-scope], [data-ca-tokens]`; a key that is not a public token throws at build, naming it, and `caThemePlugin`/`caUI` list the colour roles a half-mapped palette leaves to the preset. `tokens.json` now marks each `--ca-*` `public` or internal, carries the contrast pair of a colour role, and `search_tokens` lists only public tokens unless `internal: true`. `--ca-radius-base` (default `10px`, px or rem) is the one knob the radius scale derives from; defaults compute to the same pixels. Fixes `tokens.json` skipping the first `:root` block of `tokens.css` (it listed 142 of the tokens; it now lists them all).
