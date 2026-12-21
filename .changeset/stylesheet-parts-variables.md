---
"@codeatlasdev/ui": minor
---

A shipped style sheet now documents its variables and `data-*` hooks in `parts.json`, `list_parts` and the parts reference, like a component does (part of #1837). `styles/static.css` lists `--ca-mk-max`, `--ca-mk-gap`, `--ca-mk-hero-min-h`, `--ca-mk-nav-h`, `--ca-mk-video-ratio` and the rest of its `--ca-mk-*` knobs, plus `data-variant`, `data-tone`, `data-cols` and the other attributes it styles, so a static marketing site can be restyled through a documented surface. A sheet's variables are the `--ca-<stem>-*` names that share a stem with its own classes; public theme tokens stay in `tokens.json`.
