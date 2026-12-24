---
"@codeatlasdev/ui": minor
---

The audit finds a screen that scrolls with nothing to scroll to, two nested scrollbars  a crowded page header and a column left a screen empty (`frame-*` rules). These run by default, so a project may see new findings.

They report and do not fail a run until 6.0; `--strict` fails on them now.

Migration: v5-new-rules-report-only
