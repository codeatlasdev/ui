---
"@codeatlasdev/ui": patch
---

Escape closes one layer per press inside a modal, any number of times (#2189). Opening a menu in a `Dialog`, `Sheet` or `MobilePane` and closing it with Escape three times in a row closed the modal too: the browser lets a page refuse its own close request only a few times, and the key was never consumed. A modal with `escape={false}` closed on the third Escape for the same reason, and now stays open.
