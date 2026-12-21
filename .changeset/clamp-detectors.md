---
"@codeatlasdev/ui": patch
---

The page detectors treat a `-webkit-line-clamp` box as what it is (#1847, #1848).
- `text-zoom` and `text-spacing` report a clamp that hides text once the text grows ("clamped to 2 lines with no way to read the rest"). A clamp is exempt only when the rest can still be read: its text in a `title`, `aria-label` or `aria-description` of the box or of the link around it, or the Show more of `ClampedText`. Before, every clamp was exempt, so a clamp was the cheapest way to clear a `text-zoom` finding.
- `line-length` does not measure a clamped preview. In WebKit the characters it hides are laid on the visible rows, and a two-line preview read as lines of 85 characters. You no longer need to cut the text in the DOM to pass.
