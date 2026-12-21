---
"@codeatlasdev/ui": minor
---

`interceptLinks(root?)` sends a plain click on any internal `<a>` of your own markup to the router given to `setRouter`, with one listener on the document or the root you pass (part of #1885). It follows the same rule as the kit's links: a modified click, a `target`, a `download` or another origin stays the browser's, and a kit link inside the area navigates once. It returns its cleanup. `doctor` now warns (`spa-router`) when a plain Vite app routes on the client (it imports a router module or calls `pushState`) and never calls `setRouter`, so every link the kit draws reloads the document.
