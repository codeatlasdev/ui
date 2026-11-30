---
"@codeatlasdev/ui": major
---

Page width by recipe, line length by text (#1080). `PageShell layout="record" | "dashboard" | "settings" | "form" | "table" | "fluid"` picks the page width by what the page is: centred at `--ca-page-max-record` (90rem), a `form` column at `--ca-page-max-form` (56rem), a `table` at `--ca-page-max-table` (120rem) anchored to the start, or no cap. `.ca-measure` (`styles/text.css`) caps running text at `--ca-measure`, which goes from 68ch to 52ch: at most ~75 characters a line in the default sans, where 68ch gave ~95.

Migration: v5-measure-52ch
