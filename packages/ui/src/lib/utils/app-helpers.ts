// Helpers of the running app (history, performance, routes, shortcuts, sound, tab memory), re-exported by the root.
export type { OverlayBridge, OverlayHistoryAdapter } from "./overlay-history.js";
export { bridgeOverlaysToHistory } from "./overlay-history.js";
export { overlayStep } from "./overlay-history-entry.js";
export type { PerfMode, PerfPreference, PerfSignals } from "./perf.js";
export { lowPerformance } from "./perf.js";
export type { QuietHours } from "./quiet-hours.js";
export { isQuietAt, quietHours } from "./quiet-hours.js";
export type {
	BackAction,
	BackState,
	ResolvedRoute,
	RouteCommand,
	RouteCreate,
	RouteEntry,
	RouteMap,
	Routes,
} from "./routes.js";
export { decideBack, defineRoutes } from "./routes.js";
export type { FormattedShortcut, ShortcutNames } from "./shortcut.js";
export { formatShortcut, isApplePlatform } from "./shortcut.js";
export type { CueName, SoundProp } from "./sound-bus.js";
export { soundBus } from "./sound-bus.js";
export { emitAfterGesture, hasGesture, unlockOnGesture } from "./sound-gesture.js";
export type { TabMemory, TabMemoryOptions, TabMove, TabStacks } from "./tab-memory.js";
export { createTabMemory, decideTab, tabOf } from "./tab-memory.js";
