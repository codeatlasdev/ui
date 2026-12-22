---
"@codeatlasdev/ui": minor
---

Every `codeatlas-ui` command that reports something takes `--json` (#2180): `check`, `lint`, `doctor` (and `doctor --agents`), `migrate`, `migrate-react`, `workarounds`, `theme check` and `compare` join `routes` and `audit`. Stdout is then one JSON document and nothing else, and the exit code is the one without it. When the command could not run, stdout is empty and the reason is on stderr. `check --format json` and `migrate --report json` still work; `migrate --report json` no longer mixes a "skip" line for a file it could not parse into the document. Each command's `--help` names the keys. `check --baseline` outside a git repository exits 1 instead of recording an empty baseline.
