---
"@codeatlasdev/ui": patch
---

`seoTags` (and `<Seo>`, `seoHead`) skip `titleTemplate` when the title is the site name (`og.siteName`, or the name the template puts around `%s`): the home page reads "Acme", not "Acme · Acme".
