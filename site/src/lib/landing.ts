/**
 * Frames start empty and get their src when they come within about half a screen of the viewport: it saves the app's
 * script and layout cost until someone is about to see it.
 */
export function lazyFrames(): void {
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
	for (const f of document.querySelectorAll<HTMLIFrameElement>("iframe[data-src]")) io.observe(f);
	addEventListener("pagehide", () => io.disconnect(), { once: true });
}
