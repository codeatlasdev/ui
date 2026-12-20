---
"@codeatlasdev/ui": patch
---

`colorScheme.setPreference`, `toggle`, `setPreset`, `setStyle`, `setTokens` and `init` can be called inside an `$effect` (syncing a host theme into the store): they no longer subscribe the effect to the store, which looped with `effect_update_depth_exceeded` (#1880).
