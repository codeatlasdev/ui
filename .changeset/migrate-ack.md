---
"@codeatlasdev/ui": minor
---

`codeatlas-ui migrate` can record what you reviewed (#1798). `--ack <id>[,<id>]` writes the entries to `.codeatlas/migrations-ack.json`; later runs leave them out of the report, and `--strict` fails only on what is not acknowledged, so it works as a CI gate after an upgrade whose notes are behaviour changes. The text report groups the usages left per entry, with a count and the first three `file:line`, and ends with the `--ack` command for those ids. `--report json` lists `acknowledged`; `--report md` adds an `Acknowledged` section.
