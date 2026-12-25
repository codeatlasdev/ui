---
"@codeatlasdev/ui": patch
---

`@codeatlasdev/ui/state`: a session `restoreUser()` refuses as too old signs nobody in on that page and drops the unsent questions to the agent, `startSession` and `endSession` called from an `$effect` no longer make it depend on what they notify, and a page with blocked storage still knows who is signed in (#2887).
