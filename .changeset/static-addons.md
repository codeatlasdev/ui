---
"@codeatlasdev/ui": minor
---

Two add-ons for the marketing blocks, each in its own entry, so a page that skips them ships nothing more (part of #2081):
- `enhanceCarouselControls(root?, { previous?, next? })` from `@codeatlasdev/ui/static/carousel-controls`. Call it after `enhanceCarousel()`: it adds Previous and Next buttons around the tabs, plus an `n / total` counter that follows the rotation.
- `formHoneypot(name?, label?)` from `@codeatlasdev/ui/static/form-honeypot`: a trap field for `staticForm({ fields })` that no person meets (out of sight, `aria-hidden`, out of the Tab order, never autofilled). The endpoint drops a submission that fills it.
