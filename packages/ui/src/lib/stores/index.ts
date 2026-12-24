// stores/: the library's own runtime singletons, one instance per page: color scheme, layers, hotkeys, toasts,
// viewport, reduced motion, perf. Components read them; the package root re-exports them for the app.
// Not to be confused with state/ (`@codeatlasdev/ui/state`): the primitives an app builds its own state with
// (persisted, defineStore, seed). A new singleton the library needs goes here; a new tool for app state, there.

export type { BarEdge, BarOptions } from "./bar-insets.svelte.js";
export { barInsets, fixedBar } from "./bar-insets.svelte.js";
export type { ColorScheme } from "./color-scheme.svelte.js";
export { colorScheme } from "./color-scheme.svelte.js";
export type { FabSide } from "./fab-slot.svelte.js";
export { fabSlots, useFabSlot } from "./fab-slot.svelte.js";
export type { HotkeyInfo, HotkeyOptions } from "./hotkeys.svelte.js";
export { hotkeys, registerHotkey } from "./hotkeys.svelte.js";
export { layers } from "./layers.svelte.js";
export { perf } from "./perf.svelte.js";

export { reducedMotion, reducedTransparency } from "./reduced-motion.svelte.js";
export type { Breakpoint } from "./responsive.svelte.js";
export { responsive } from "./responsive.svelte.js";
export { viewport } from "./viewport.svelte.js";
export type { TransparencyPreference } from "./transparency.svelte.js";
export { transparency } from "./transparency.svelte.js";
export { pageVisibility } from "./visibility.svelte.js";
