import { SEED_MAX_AGE, SEEDED_ATTRIBUTE, SESSION_KEY } from "../../state/seed-keys.js";

// ─── Head helpers for the first paint (#973) ─────────────────────────────────
// String helpers like `themeHead`/`seoHead`: put them in `<head>` (SvelteKit `transformPageChunk`,
// Astro `caUI(theme, { head })`). Critical-path bytes, so the scripts stay tiny and dependency free.

export interface ScrollRestoreOptions {
	/**
	 * `id` of an element at the very end of `<body>`. On Chromium the first paint waits for it
	 * (`<link rel=expect blocking=render>`) so the restored position is the first frame. Without such an element
	 * the browser waits for the end of parsing, which is the same moment. @default "ca-scroll-end"
	 */
	end?: string;
}

/**
 * Restores the scroll position of a reload or a back/forward navigation before the first paint, on a
 * full document load (in-app navigation is the router's job). A fresh navigation (a link, the address bar)
 * always starts at the top.
 *
 * - `history.scrollRestoration = "manual"`: the browser's own restore happens after first paint and
 *   fights this one.
 * - The position is saved on `pagehide`, per `pathname + search`, in `sessionStorage`. With a layer open on iOS the
 *   window reads 0: it is then the offset the scroll lock gave the body (#2791).
 * - It is restored when parsing ends (`DOMContentLoaded`) and once more on `load` when the page was
 *   still shorter than the saved position (late content).
 * - Chromium: `<link rel=expect blocking=render>` holds the first paint until then, so no frame
 *   shows the top. Engines without `rel=expect` (WebKit): `html[data-ca-restoring]` hides the page, and
 *   only when there is a position to restore, so a normal visit never flashes blank.
 */
export function scrollRestoreHead({ end = "ca-scroll-end" }: ScrollRestoreOptions = {}): string {
	const script = /* js */ `(function(h,k,y,n){
n=performance.getEntriesByType("navigation")[0];
history.scrollRestoration="manual";
k="ca-scroll:"+location.pathname+location.search;
addEventListener("pagehide",function(){try{sessionStorage.setItem(k,scrollY||-parseFloat(document.body.style.top)||0)}catch(e){}},true);
try{y=+sessionStorage.getItem(k)}catch(e){}
if(!y||!n||!/^(reload|back_forward)$/.test(n.type))return;
if(!document.createElement("link").relList?.supports?.("expect"))h.setAttribute("data-ca-restoring","");
function go(e){scrollTo(0,y);
if(e.type=="load"||h.scrollHeight-innerHeight>=y){h.removeAttribute("data-ca-restoring");removeEventListener("load",go);document.removeEventListener("DOMContentLoaded",go)}}
document.addEventListener("DOMContentLoaded",go);addEventListener("load",go)
})(document.documentElement)`.replace(/\n/g, "");
	return `<link rel="expect" href="#${encodeURIComponent(end)}" blocking="render"><style>html[data-ca-restoring]{visibility:hidden}</style><script>${script}</script>`;
}

/**
 * Marks `<html data-ca-loading>` until two animation frames have run, with transitions and entrance
 * animations off while it is set, so the first paint never animates from a default state (a theme
 * or a stored preference applied after the first frame, a component entering on mount).
 *
 * Animations get a zero duration instead of `animation: none`: they finish at once and do not start
 * again when the class goes away. Infinite loops keep running.
 */
export function firstPaintGuardHead(): string {
	return `<style>html[data-ca-loading] *,html[data-ca-loading] *::before,html[data-ca-loading] *::after{transition:none!important;animation-duration:0s!important;animation-delay:0s!important}</style><script>(function(h,r){h.setAttribute("data-ca-loading","");r=requestAnimationFrame;r(function(){r(function(){h.removeAttribute("data-ca-loading")})})})(document.documentElement)</script>`;
}

/**
 * Marks `<html data-ca-seeded>` before the first paint when this device remembers a signed-in person from the last
 * `maxAge` (24 hours): the app can open on their cached data (`createSeed`, `restoreUser` from `@codeatlasdev/ui/state`),
 * so `SplashScreen` stays out of the way and no splash flashes before the first screen. Reads the key `restoreUser`
 * and `startSession` write; with no session, or an old one, nothing is set.
 */
export function seededHead({ maxAge = SEED_MAX_AGE }: { maxAge?: number } = {}): string {
	return `<style>html[${SEEDED_ATTRIBUTE}] .ca-splash{display:none}</style><script>(function(h){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(SESSION_KEY)}));if(p&&p.u&&Date.now()-p.at<=${Math.floor(maxAge)})h.setAttribute(${JSON.stringify(SEEDED_ATTRIBUTE)},"")}catch(e){}})(document.documentElement)</script>`;
}
