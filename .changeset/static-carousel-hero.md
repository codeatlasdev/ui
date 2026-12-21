---
"@codeatlasdev/ui": minor
---

`carousel({ variant: "hero" })` from `@codeatlasdev/ui/static/carousel` (part of #1837): a full-width hero slider for slides that each hold a `hero({ variant: "cover" })`. The slides share one grid cell, so the carousel keeps the tallest slide's height and the page below does not move; the shown slide fades in over the last (`--ca-mk-carousel-fade`) and its cover image zooms in slowly (`--ca-mk-carousel-zoom`). The Pause/Play button and the tabs sit over the slide's foot in the media colour, and below 600px the tabs are dots that keep the slide name as their accessible name. No new script: `enhanceCarousel()` is unchanged, and under reduced motion nothing fades, zooms or rotates.
