---
"@codeatlasdev/ui": patch
---

A filter value with a comma in it (`ACME, Inc`) stays one value in the URL: `urlParam.list`, and with it `useTableState`, read it back as two, so the table showed no rows. The comma inside a value is now `%2C` in the param's value (`%252C` in the address bar), in filters from `legacy` links too. Links already saved read as before, unless a value in them already holds a literal `%2C` or `%25`. Code that splits the raw param itself should read it with `readUrlState` (#2902).
