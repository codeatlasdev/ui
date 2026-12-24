// Where the site's floating links sit on a wide template screen: beside the product's controls, never on them, and out
// of the way while the page scrolls down.
import { controlSpans, freeTop } from "./bar-spot";

export function tabSpot() {
	let away = $state(false);
	/** `null` until the screen is measured, and while no place is free of the product's controls. */
	let top = $state<number | null>(null);

	function place(tab: HTMLElement) {
		// Its resting column, not where it is now: while away it is moved off the screen.
		const { offsetWidth: width, offsetHeight: height } = tab;
		const right = document.documentElement.clientWidth - parseFloat(getComputedStyle(tab).right);
		const gap = 20;
		const max = innerHeight - height - gap;
		top = freeTop(
			{ left: right - width, right, height },
			{ preferred: max, min: gap, max },
			controlSpans(tab)
		);
	}

	return {
		get top() {
			return top;
		},
		get hidden() {
			return away || top === null;
		},
		/** Follows the page until the returned function runs. `own` holds what is not the product. */
		follow(tab: () => HTMLElement | undefined, own: string): () => void {
			let timer: ReturnType<typeof setTimeout> | undefined;
			const rest = () => {
				timer = undefined;
				away = false;
				const el = tab();
				if (el) place(el);
			};
			// A page that changes all the time must not postpone the measure for ever.
			const soon = () => {
				timer ??= setTimeout(rest, 300);
			};
			const last = new WeakMap<EventTarget, number>();
			const onScroll = (e: Event) => {
				const el = e.target === document ? document.scrollingElement : (e.target as Element);
				if (!el) return;
				const before = last.get(el) ?? 0;
				last.set(el, el.scrollTop);
				if (el.scrollTop === before) return;
				away = el.scrollTop > before;
				clearTimeout(timer);
				timer = setTimeout(rest, away ? 700 : 150);
			};
			const changes = new MutationObserver((list) => {
				if (list.some((m) => !(m.target as Element).closest?.(own))) soon();
			});
			changes.observe(document.body, {
				childList: true,
				subtree: true,
				attributes: true,
				attributeFilter: ["hidden", "open", "class"],
			});
			document.addEventListener("scroll", onScroll, { capture: true, passive: true });
			document.addEventListener("transitionend", soon);
			addEventListener("resize", soon);
			soon();
			return () => {
				clearTimeout(timer);
				changes.disconnect();
				document.removeEventListener("scroll", onScroll, { capture: true });
				document.removeEventListener("transitionend", soon);
				removeEventListener("resize", soon);
			};
		},
	};
}
