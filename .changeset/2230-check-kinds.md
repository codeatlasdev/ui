---
"@codeatlasdev/ui": minor
---

`codeatlas-ui check` reports a token in a property of another kind (`token-kind`): `color: var(--ca-text-caption)` is a `font` shorthand, so the browser dropped it silently. The hint of `unknown-token` offers only names the property takes, and `tokens.json` and `search_tokens` say the `kind` of each token (#2230).

`ui-guard.config.json` takes `breakpoints` (`[768, 1025]`) and `motion` (`{ "maxDurationMs": 1200 }`), next to `scale`: what the app declares passes, anything else is still reported (#2231).

`doctor` counts `codeatlas-ui check` as the guard, and in a workspace sees it in the root's scripts and in the files they run. `init --with lint` adds `check:ui` (`codeatlas-ui check`) instead of `lint:ui` (#2220).

Fixed: with `styles/type-roles.css` imported, long text (`.ca-prose`) lost its colour, because that sheet declared `--ca-text-body` as a font and the core reads it as a colour. The shorthand is now `--ca-text-body-font`; `.ca-text-body` is unchanged.
