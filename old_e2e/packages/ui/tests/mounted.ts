import { afterEach } from "vitest";

/**
 * Elements a test appends to <body> by hand: `track(el)` appends it and `afterEach` removes every one.
 * Call once at the top of a file, outside any `describe`.
 */
export function useMounted() {
	const mounted: HTMLElement[] = [];
	afterEach(() => {
		for (const el of mounted.splice(0)) el.remove();
	});
	return (el: HTMLElement) => {
		document.body.append(el);
		mounted.push(el);
		return el;
	};
}
