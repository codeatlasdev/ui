---
"@codeatlasdev/ui": minor
---

Page visibility (#662): `pageVisibility` is one shared signal for "the page is in the background" (`visible`, `init()`, `<html data-ca-hidden>`). While hidden a toast's timer stops counting and a carousel does not autoplay; on return, finite animations land on their end state instead of replaying in a burst.
