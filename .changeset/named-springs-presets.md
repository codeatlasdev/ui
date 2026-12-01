---
"@codeatlasdev/ui": minor
---

Five more named springs (#1228), so every spring an app used maps to a name instead of loose numbers: `glide` (light, no overshoot, 432 ms: a dock icon, a panel link, a chevron), `heavy` (mass 1, 2% overshoot, 466 ms: a side panel or media viewer), `pop` (13% overshoot, 391 ms: a small element answering a tap), `rebound` (23%, 590 ms: a sheet) and `wobble` (34%, 757 ms: the chosen item). Each is in `springs`, in `SpringName`, and as `--ca-spring-<name>` and `--ca-spring-<name>-duration` in `@codeatlasdev/ui/styles/springs.css` (0 ms under `prefers-reduced-motion`). `nearestSpring` now names one of eight presets; the 0.05 limit is unchanged. The transitions page lists the springs with their typical uses. The opt-in `springs.css` grows from about 0.5 kB to 2.2 kB gzip; no other file changes size.
