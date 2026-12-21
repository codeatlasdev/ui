---
"@codeatlasdev/ui": minor
---

`cardGrid({ variant: "overlay" })` from `@codeatlasdev/ui/static` (part of #1837): a card with an `image` puts its title, text, meta and footer over a tall photo, on a dark veil at its foot, in the light media colour. The ratio is `--ca-mk-card-ratio` (3 / 4) and the veil `--ca-mk-card-veil`; the text holds at least 9:1 over a pure white photo at the default card size. A card without an image keeps the default look, and the markup order is the same as the default card. The grid carries `data-variant="overlay"` and each photo card `data-media`. In forced colors the text sits on a system surface.
