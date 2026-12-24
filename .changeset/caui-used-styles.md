---
"@codeatlasdev/ui": minor
---

`caUI(theme, { styles: "used" })`: a page of an Astro app links the style sheets of the components it imports. Without the option it links those of every component any page of the site uses, as soon as one file imports from the package root. The default stays `"all"`: with `"used"`, markup of your own that has the class of a component (`<a class="ca-btn">`) needs a file of the page to import that component (#2781).
