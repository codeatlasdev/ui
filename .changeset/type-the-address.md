---
"@codeatlasdev/ui": patch
---

`codeatlas-ui audit`, `compare` and `pick` take an address without `http://`, such as `localhost:5173/orders` or `:5173`. When nothing answers, the output says which address was tried and what to run next (#2797).
