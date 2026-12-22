---
"@codeatlasdev/ui": minor
---

`codeatlas-ui workarounds` says which release fixed each issue, whether the app has it (`fixed in 5.1.0, you have 5.0.0`), and prints the release notes that cite the issue, with what to use instead. `--closed-in <version>` lists only the markers that version makes unnecessary, and `--json` adds `installed`, `releasedIn` and `notes`. The MCP tool `get_issue_fix` answers the same for one issue (#2233, #2193).

A reason with parentheses is read whole: `ca-ui-workaround(pending:my-slug): the bar (200% text)` used to lose its end (#2233).

A build of `main` between releases is published on request on the `next` dist-tag, `bun add @codeatlasdev/ui@next` (#2193).
