export type { ScrollRestoreOptions } from "../integrations/head/first-paint.js";
export {
	firstPaintGuardHead,
	scrollRestoreHead,
	seededHead,
} from "../integrations/head/first-paint.js";
export { setThemeDefaults } from "../stores/theme-defaults.js";
export type { PresetDefinition, ResolvedTheme, ThemeDefinition } from "../theme/define.js";
export { defineTheme, designTokens, themeCSS } from "../theme/define.js";
export type { DesignStyle, DesignStyleId } from "../theme/styles.js";
export { DESIGN_STYLES, designStyle, mergeTheme } from "../theme/styles.js";
export type { Prepaint, ThemeOptions } from "../integrations/head/theme-script.js";
export { useAppBack } from "./app-back.svelte.js";
export type { CaError, CreateErrorHandlerOptions } from "./create-error-handler.js";
export { createErrorHandler } from "./create-error-handler.js";
export { type NativeFeelOptions, nativeFeel } from "./native-feel.js";
export { back } from "./navigation-depth.js";
export { navigationTransition } from "./navigation-transition.js";
export { default as NavigationProgress } from "./navigation-progress.svelte";
export { default as OverlayHistory } from "./overlay-history.svelte";
export { closeThenGoto } from "./overlay-navigation.js";
export { pendingLink } from "./pending-link.svelte.js";
export { default as RouteAnnouncer } from "./route-announcer.svelte";
export { default as UnsavedGuard } from "./unsaved-guard.svelte";
export { caThemeHandle } from "./theme-handle.js";
export type { IslandTheme, RouteThemes, ThemeHandleOptions } from "./theme-route.js";
export { setRouteTheme } from "./theme-route.js";
export { useUrlPanel } from "./url-panel.svelte.js";
export { kitUrl } from "./url-state.js";
export { useBreadcrumbs } from "./use-breadcrumbs.svelte.js";
export { usePageTitle } from "./use-page-title.svelte.js";
export { warmOnIdle } from "./warm-on-idle.js";
