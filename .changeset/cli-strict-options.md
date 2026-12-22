---
"@codeatlasdev/ui": minor
---

`codeatlas-ui <command> --help` prints that command's options and exit codes and runs nothing (#2171). Before, `--help` was ignored after a command: `init --write --help` wrote the files. Every command now refuses what it does not take, with the nearest name, before it touches the project (exit 1; 2 for `lint` and `compare`, where 1 is a finding): an unknown option (`lint --ruls px` used to ignore it and report clean), an option without its value, an unknown command, and a path that does not exist (`lint`, `migrate`, `migrate-react`, `workarounds`). `--option=value` works like `--option value`, and `check --baseline src/a.svelte` says that a baseline covers the whole project instead of dropping the file. A script that passed an option a command never had must remove it. `tokens import --dir` works now (it was ignored), and `doctor --agents` takes no list: it always reported every agent.
