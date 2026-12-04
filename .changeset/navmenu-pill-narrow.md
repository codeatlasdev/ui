---
"@codeatlasdev/ui": patch
---

`NavigationMenu variant="pill"` no longer widens a narrow page. The bar kept every item on one line and grew past its container (353px in a 277px box on a 375px phone, so the whole page scrolled sideways). Now it scrolls inside itself when it does not fit, starts at its first item instead of centring off the edge, and is unchanged where it fits. The panels still open centred under the bar, in the top layer.
