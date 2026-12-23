---
"@codeatlasdev/ui": patch
---

`codeatlas-ui` writes its whole output to a pipe (#2755). A report over 64 KB was cut there, so `check --json` on a large app did not parse and an agent reading the text saw part of the findings. A reader that stops early (`| head`) ends it quietly, with the exit code of the command.
