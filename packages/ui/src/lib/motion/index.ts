// @codeatlasdev/ui/motion: entrances, a cascade, a sliding active marker, a live-value flash, a
// counting number and a confetti burst. Opt-in, on the `--ca-duration-*`/`--ca-ease-*` tokens, with no
// dependency; every effect shows the final state under `prefers-reduced-motion` and without JavaScript.

export { default as AnimatedNumber } from "./AnimatedNumber.svelte";
export type { CelebrateOptions } from "./celebrate.js";
export { celebrate } from "./celebrate.js";
export { fadeIn } from "./fade.js";
export { liveFlash } from "./flash.js";
export { slideMarkers } from "./markers.js";
export type { EntranceOptions, RevealOptions, StaggerOptions } from "./reveal.js";
export { reveal, stagger } from "./reveal.js";
export { transitionType } from "./transition-type.js";
export type { TransitionType, ViewTransitionOptions } from "./view-transition.js";
export { viewTransition, vtName } from "./view-transition.js";
