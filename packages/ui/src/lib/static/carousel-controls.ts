// ─── enhanceCarouselControls: Previous / Next and an n / total counter for a carousel (#2081) ────────────────────
// Its own entry, `@codeatlasdev/ui/static/carousel-controls`, so `./static/carousel` does not carry it. Call it
// after `enhanceCarousel()`: it drives the tabs that one builds.

export interface CarouselControlsLabels {
	/** Name of the button that shows the slide before. */
	previous?: string;
	/** Name of the button that shows the slide after. */
	next?: string;
}

/**
 * Adds a Previous and a Next button around the tabs of every carousel `enhanceCarousel()` wired, and an `n / total`
 * counter, hidden from assistive tech (the tabs and the slide names already say it). A button chooses the
 * neighbouring tab, so the carousel's own rules (inert slides, the live region, the pause) apply, and the counter
 * follows the rotation. A carousel without its script is left alone. Returns a function that removes what it added.
 */
export function enhanceCarouselControls(
	root: ParentNode = document,
	{ previous = "Previous slide", next = "Next slide" }: CarouselControlsLabels = {}
): () => void {
	const offs = [...root.querySelectorAll<HTMLElement>("[data-ca-carousel]")].flatMap((c) => {
		const list = c.querySelector<HTMLElement>(".ca-mk-carousel__tabs");
		const tabs = [...(list?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])];
		if (!list || !tabs.length) return [];
		const at = () =>
			Math.max(
				0,
				tabs.findIndex((t) => t.getAttribute("aria-selected") === "true")
			);
		const step = (label: string, by: number) => {
			const b = document.createElement("button");
			b.type = "button";
			b.className = "ca-mk-carousel__step";
			b.dataset.step = by > 0 ? "next" : "previous";
			b.setAttribute("aria-label", label);
			b.addEventListener("click", () => tabs[(at() + by + tabs.length) % tabs.length]?.click());
			return b;
		};
		const before = step(previous, -1);
		const after = step(next, 1);
		const count = document.createElement("span");
		count.className = "ca-mk-carousel__count";
		count.setAttribute("aria-hidden", "true");
		const render = () => {
			count.textContent = `${at() + 1} / ${tabs.length}`;
		};
		list.before(before);
		list.after(after, count);
		render();
		const watch = new MutationObserver(render);
		watch.observe(list, { attributes: true, attributeFilter: ["aria-selected"], subtree: true });
		return [
			() => {
				watch.disconnect();
				for (const added of [before, after, count]) added.remove();
			},
		];
	});
	return () => {
		for (const off of offs) off();
	};
}
