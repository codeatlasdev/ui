---
"@codeatlasdev/ui": minor
---

Liquid Glass values as a recipe (#1226): `defineTheme({ glass: { blur, saturate, fill, overlayFill, edge } })` writes `--ca-blur-regular`, `--ca-glass-tint`, `--ca-overlay-bg` and `--ca-surface-glass-edge` under `data-style="glass"` only, with the edge as an inset `box-shadow` and no border. A value that could leave its declaration throws at build; an `overlayFill` whose text falls under 4.5:1 is reported by `presetContrastIssues`, `codeatlas-ui theme check` and the build. `mergeTheme` merges the option.

`CornerAssistant` and `useFabSlot` (#1225): a help character from any snippet or SVG fixed to a bottom corner, `side="auto"` that leaves the right corner to a `useFabSlot("right")` holder, a speech bubble (`role="status"`) that Esc and a close button dismiss, and a walk that stops under `prefers-reduced-motion`.
