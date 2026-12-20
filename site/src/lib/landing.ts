// Landing choreography. Booted on idle from index.astro. The HTML/CSS is already the final state;
// this only adds the headline's strike-and-rewrite. Cleanup runs on pagehide (bfcache safe).
import { destroyMotion, gsap, reduced, ScrollTrigger, startScroll } from "./motion";

const $$ = <T extends Element>(s: string) => [...document.querySelectorAll<T>(s)];

export function boot(): void {
	addEventListener("pagehide", () => destroyMotion(), { once: true });
	if (reduced()) return;

	startScroll();
	heroIntro();

	// Fonts and islands change layout after first paint.
	void document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

/** The strike-and-rewrite headline: old phrase is struck, the new one is written over it. */
function heroIntro(): void {
	const old = document.querySelector<HTMLElement>("[data-old]");
	const next = document.querySelector<HTMLElement>("[data-new]");
	if (!old || !next) return;
	const tl = gsap.timeline({ delay: 0.25, defaults: { ease: "power3.out" } });
	// Only the headline gesture animates. The lead, the actions and the stage are content:
	// they are painted by the server and never hidden again (hiding them on idle boot made
	// them blink out and return seconds later).
	tl.fromTo(old, { "--strike": 0 }, { "--strike": 1, duration: 0.7, ease: "power2.inOut" }).fromTo(
		next,
		{ clipPath: "inset(0 100% 0 0)" },
		{ clipPath: "inset(0 0% 0 0)", duration: 0.9, ease: "power2.inOut" },
		"+=0.1"
	);
}

/**
 * Frames start empty and get their src when they come within about half a screen of the viewport.
 * Runs for everyone (reduced motion, touch): it saves the embed's script and layout cost until it is useful.
 * Without JS the frame stays empty, so a plain link next to it is the fallback (see index.astro).
 */
export function lazyFrames(): void {
	const frames = $$<HTMLIFrameElement>("iframe[data-src]");
	if (!frames.length) return;
	const io = new IntersectionObserver(
		(entries) => {
			for (const e of entries) {
				if (!e.isIntersecting) continue;
				const f = e.target as HTMLIFrameElement;
				f.src = f.dataset.src ?? "";
				io.unobserve(f);
			}
		},
		{ rootMargin: "40% 0px" }
	);
	for (const f of frames) io.observe(f);
	addEventListener("pagehide", () => io.disconnect(), { once: true });
}
