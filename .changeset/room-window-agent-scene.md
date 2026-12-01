---
"@codeatlasdev/ui": minor
---

Voice and video rooms, native window chrome, WebMCP and a hero scene helper, all additive. `@codeatlasdev/ui/room`: `StageGrid` (best-fit 16/9 or 1/1 grid with spotlight, sidebar, "+N" overflow, stable order and arrow-key navigation), `StageTile` (speaking ring on compositor properties, mute, deafen and LIVE badges, throttled announcements), `CallControls` and `CallToggle`, and feature-detected `toggleFullscreen` and `togglePictureInPicture`; `Avatar` gets `speaking`. `@codeatlasdev/ui/window`: `TitleRow`, `CaptionButtons`, `AppMenu` and the `windowChrome` platform probe, one title row on every OS. `@codeatlasdev/ui/agent`: `registerAgentTools` over `document.modelContext` or `navigator.modelContext`, unregistering on abort. `perf.allowHeavyEffects`, `SceneHost` in `@codeatlasdev/ui/scene` (lazy scene, static fallback, `hold`) `AuthLayout panelTone="none"` and `AuthCard surface="frosted"` (a translucent form card, the blur from `data-ca-blur`).
