---
"@codeatlasdev/ui": patch
---

`codeatlas-ui workarounds` no longer ignores a marker it cannot read (#1854). A near miss like `ca-ui-workaround(#123, reason)` excused nothing and was never listed: one codebase had 56 of them. It is now reported as `marker-format` with the exact line to write instead (`ca-ui-workaround(#123): reason`), and `--strict` fails on it. A numbered marker takes any separator after `(#123)` (`:`, a dash or none), and its reason no longer keeps a block comment's `*/`. `lint` and `workarounds` read markers with one shared parser.
