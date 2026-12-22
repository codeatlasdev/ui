---
"@codeatlasdev/ui": patch
---

`deckColor(color)` in `@codeatlasdev/ui/map` turns a theme colour into a deck.gl one (#2206). `mapColors()` and `tokenColor()` give alpha as 0-1 and deck.gl reads 0-255, so a layer that took them as the docs showed, `getFillColor: mapColors().brand`, was drawn at 1/255: an empty map with no error. Wrap them: `getFillColor: deckColor(c.brand)`. The ready-made layers and `MapDraw` were right already.
