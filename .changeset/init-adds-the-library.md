---
"@codeatlasdev/ui": minor
---

`init --write` adds `@codeatlasdev/ui` to the app's dependencies and prints the install command: it wrote imports of a package the app did not have. `npx @codeatlasdev/ui <command>` and `pnpm dlx @codeatlasdev/ui <command>` work: they stopped at "could not determine executable to run". The text file of a docs page keeps its install and configuration blocks, and `llms.txt` starts with the setup (#2310).
