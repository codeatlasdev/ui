---
"@codeatlasdev/ui": minor
---

Screen state in the URL (#1020): `useUrlState(schema)` with typed params (`urlParam.text`, `choice`, `int`, `flag`, `optional`, `list`, `date`) keeps a filter, search, sort, tab, page or open item in the URL, so a reload, back and forward, and a shared link restore the screen. A default stays out of the URL, an invalid value reads as the default, other params are left alone, typing replaces the history entry, and writes in one tick are one navigation. `historyUrl` (default) uses the History API; `kitUrl` from `@codeatlasdev/ui/kit` navigates with `goto`. `readUrlState`/`writeUrlState` are the same rules as pure functions.
