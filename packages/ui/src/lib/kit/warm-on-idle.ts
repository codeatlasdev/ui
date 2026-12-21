import { preloadCode } from "$app/navigation";
import { createWarmOnIdle } from "../actions/warm-on-idle.js";

/**
 * Loads the code of likely next routes when the browser is idle, with SvelteKit's `preloadCode`. Never while
 * a finger is down and never with Save-Data or a 2G connection. The routes the service worker already
 * precaches for the boot do not need to be listed.
 * @example `<nav {@attach warmOnIdle(["/orders", "/customers"])}>`
 */
export const warmOnIdle = /* @__PURE__ */ createWarmOnIdle((route) => preloadCode(route));
