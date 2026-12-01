---
"@codeatlasdev/ui": minor
---

Live page pieces: `AvailabilityBar` (an interval bar that draws what nobody measured as no data), `PulseDot` (a pulse only on screen and never under reduced motion), `Sparkline` gaps (a `null` breaks the line), and `formatTimeInZone` with the SSR time zone risk documented. `EmptyState` gains `scene`, `art`, `sceneSize` and `sceneLabel` with ten token-drawn `EmptyScene`s. `InstallGuide` shows the install steps of the detected browser and system on a drawn screen (`installGuide` from `/pwa`), and `InstalledWelcome` greets the first launch of the installed app. `Section` gets `lazy` (`content-visibility: auto`), and `/motion` gets `viewTransition` and `vtName`.
