---
"@codeatlasdev/ui": major
---

One column for the page: `AppShellLayout` takes a `banner` snippet (a notice above every page) in the `PageShell` column, on the title's edge; `PageShell contentMaxWidth` caps the body only, under the title, so titles stop moving between routes; `PageShell width="reading"` puts the capped body under the title instead of centring it (#1337).

Migration: v5-pageshell-reading-start
