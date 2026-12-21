---
"@codeatlasdev/ui": minor
---

`teamGrid({ variant: "polaroid" })` from `@codeatlasdev/ui/static` (part of #1837): each photo sits in a paper frame (`--ca-mk-team-paper`, the same in a light and a dark scheme) with the name, role and `city` written below in ink. From 900px the cards are tilted by a repeating pattern and every other one is offset, like prints scattered on a table; a hovered or focused card straightens. Below 900px they are a strip that scrolls sideways and snaps to each card. One card's tilt is `--ca-mk-team-tilt` on `.ca-mk-member:nth-child(n)`. The tilt transition follows reduced motion, and in forced colors each frame gets a border.
