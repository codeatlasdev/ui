---
"@codeatlasdev/ui": minor
---

`Spinner`, `BrandMark` and `PrintMark` take the kit's size names: `sm`, `md` and `lg` (#2688). `<Spinner size="sm" />` passed the types and drew a spinner as large as its container. `size` is now `"sm" | "md" | "lg"`, a number of pixels or a length with its unit; another word is a type error, and at run time it is drawn at `md`. `codeatlas-ui lint` no longer reports the `initial-value` of an `@property`, which cannot be a token.
