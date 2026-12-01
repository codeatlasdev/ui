# When the library gets in your way

A bug, a missing prop or component, a migration step the guide does not cover, or docs that lie. Do both, in this order:

1. **Work around it in the user's code, visibly.** Keep the workaround small and put one marker line next to it: `// ca-ui-workaround(#<n>): <one line why>` (`<!-- ca-ui-workaround(#<n>): <why> -->` in markup). `<n>` is the issue number from step 2; until you have it, write `#0` and fix it afterwards. `bunx @codeatlasdev/ui workarounds` lists the markers and which issues are closed, so the workaround can be removed after an upgrade.
2. **Report it.** Call `report_issue({ kind, title, component?, expected, actual, repro?, workaround?, version? })` (`kind`: `bug`, `missing`, `migration-gap`, `docs`). It returns a sanitized body, the list of redactions and a prefilled issue-form URL plus a `gh issue create` command. It never posts: show the user the body and open the URL or run the command. First search existing issues (`gh issue list --repo codeatlasdev/ui --search "<words>"`) and use that number in the marker instead of opening a duplicate.

Privacy rules for every field you write (the tool redacts again, but do not rely on it): neutral names only (`Item A`, `user@example.com`). Never include project, company or customer names, file paths, URLs other than ui.codeatlas.com.br and github.com/codeatlasdev, env variable names or values, tokens, emails, IPs, data or business logic. The repro is the smallest snippet that shows the problem with generic names, not an excerpt of the user's file.
