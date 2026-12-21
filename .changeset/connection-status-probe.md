---
"@codeatlasdev/ui": minor
---

`ConnectionStatus` takes `probe` and `probeEvery` (part of #1829): a Wi-Fi with no route to the server still reports `online`, so the app can say whether it reaches its server (`() => fetch("/me", { method: "HEAD" }).then((r) => r.status < 500)`). While the browser is online the probe runs on mount, when the network comes back and every `probeEvery` ms (30 s); `false` or a rejection shows the offline banner. An explicit `status` still wins, and then the probe never runs.
