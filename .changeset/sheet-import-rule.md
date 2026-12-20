---
"@codeatlasdev/ui": minor
---

`codeatlas-ui check` and `doctor` report `sheet-import` (#1856): markup that uses a class of a style sheet `global.css` does not include (`.ca-truncate`, `.ca-clamp`, `.ca-measure` of `styles/text.css`, `.ca-mark-*` of `styles/marks.css`) while no file of the app imports that sheet. The class did nothing and nothing said so. The finding names the sheet and the import line. Which class comes from which sheet is read from `parts.json`, where a sheet that `global.css` bundles (`materials.css`) now lists `global.css` as its import.
