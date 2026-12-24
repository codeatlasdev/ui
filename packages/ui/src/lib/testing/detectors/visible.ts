/** What the page code of `detect` and `detectPage` reads from its window (selector.ts and here). */
export interface PageHelpers {
	__caSel(this: void, el: Element): string;
	__caVisible(this: void, el: Element): boolean;
}

/**
 * What `detect` and `detectPage` call visible: a box on screen, whatever it holds. The other detectors read text and use
 * `__caSeen` (selector.ts), so they do not carry this one. Self-contained: it runs in the page.
 */
export function installVisible(): void {
	(window as unknown as PageHelpers).__caVisible = (el) => {
		const cs = getComputedStyle(el);
		const { width, height } = el.getBoundingClientRect();
		return !(
			cs.display === "none" ||
			/hidden|collapse/.test(cs.visibility) ||
			cs.opacity === "0" ||
			el.closest("[hidden],[aria-hidden='true'],[inert]") ||
			// A closed `<details>` keeps the boxes of what it does not paint.
			el.checkVisibility?.() === false ||
			// Nothing, or a pixel: a visually hidden box (`ca-sr-only`, the live region of `announce()`).
			width * height <= 1
		);
	};
}
