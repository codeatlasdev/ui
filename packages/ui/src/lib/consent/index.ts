// ─── @codeatlasdev/ui/consent ─────────────────────────────────────────────────
// The "allow this app to connect" screen, presentation only: a subpath of its own, so a page without it pays nothing.

export { default as AppLinkHeader } from "./AppLinkHeader.svelte";
export { default as ConsentScreen } from "./ConsentScreen.svelte";
export type { Risk } from "./consent.js";
export { highestRisk, hostOf } from "./consent.js";
export type { Permission } from "./PermissionList.svelte";
export { default as PermissionList } from "./PermissionList.svelte";
export { default as RedirectHostCard } from "./RedirectHostCard.svelte";
export { default as UnverifiedAppAlert } from "./UnverifiedAppAlert.svelte";
