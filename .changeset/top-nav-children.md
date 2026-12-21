---
"@codeatlasdev/ui": minor
---

`TopNav` takes `children` (#1818): put a `NavigationMenu variant="pill"` there for a bar of grouped pills with sectioned panels. It replaces the module links and their More menu between `brand` and `actions`, the pill centres itself, and its panels open over the page. The bar keeps its height, so the shell's insets still match it. `modules` is now optional and is not read when `children` is passed.
