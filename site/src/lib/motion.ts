// The one motion runtime for the landing page: GSAP for the headline gesture, Lenis as the only smooth-scroll
// engine. Contract: the HTML/CSS already renders every final state, and nothing is hidden waiting for a scroll
// (content that fades in on scroll is missing for a screenshot, an audit, find-in-page and a fast reader).
//   reduced motion -> nothing runs.
//   touch / narrow -> native scroll.
// Glass rule: only opacity, clip-path and transforms on inner wrappers; never on a backdrop-filter element or its ancestors.

import { mediaBelow } from "@codeatlasdev/ui";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);
// The mobile URL bar resizes the viewport; refreshing on it makes triggers jump.
ScrollTrigger.config({ ignoreMobileResize: true });

export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Phones and tablets: native scroll only. Mirrors the `touch` class set by the inline script in index.astro. */
export const touch = () =>
	matchMedia("(pointer: coarse)").matches || matchMedia(mediaBelow("md")).matches;
export { gsap, ScrollTrigger };

let lenis: Lenis | undefined;
let tick: ((t: number) => void) | undefined;

/** Starts Lenis and wires it to ScrollTrigger. Idempotent. */
export function startScroll(): Lenis | undefined {
	if (reduced() || touch() || lenis) return lenis;
	lenis = new Lenis({ lerp: 0.12, smoothWheel: true, anchors: { offset: -72 } });
	lenis.on("scroll", ScrollTrigger.update);
	tick = (t) => lenis?.raf(t * 1000);
	gsap.ticker.add(tick);
	gsap.ticker.lagSmoothing(0);
	return lenis;
}

export function stopScroll() {
	if (tick) gsap.ticker.remove(tick);
	lenis?.destroy();
	lenis = undefined;
	tick = undefined;
}

/** Teardown for bfcache/page swaps. */
export function destroyMotion(): void {
	for (const t of ScrollTrigger.getAll()) t.kill();
	gsap.killTweensOf("*");
	stopScroll();
}
