---
"@codeatlasdev/ui": minor
---

omp gets the same gates as the other agents (#1809). The module `codeatlas-ui init --agents omp` writes now sends the turn back from `session_stop` while findings are left: `{ continue: true, additionalContext }`, at most `STOP_ROUNDS` times, main session only. It injects the start text ("codeatlas-ui is set up… a screen is done when…") once before the first prompt through `before_agent_start`, and runs the check asynchronously, so a 60-second check no longer blocks omp's event loop. `check --emit` gains the `omp-stop` and `omp-start` targets. Re-run `codeatlas-ui init --agents omp --write` to update the module.
