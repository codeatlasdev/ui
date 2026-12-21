---
"@codeatlasdev/ui": minor
---

`init --agents` links the skills to the installed package instead of copying them (#1858). When `@codeatlasdev/ui` is in `node_modules` (the app's own or a workspace root's), each skill in `.claude/skills` and `.agents/skills` is a symlink to `node_modules/@codeatlasdev/ui/skills/<name>` (a junction on Windows), listed in `.gitignore`. A package update now updates the skills with no new `init`, and an app commits none of the 471 skill files. Every shipped skill is wired, `codeatlas-dx` and `codeatlas-writing` included. Without the package installed, the skills stay stamped copies, as before; a copy `init` wrote earlier becomes a link on the next `init --agents --write`, and `doctor --agents` calls a link current at any version.
