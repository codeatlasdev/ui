import { observedBlockSize } from "../../utils/observed-size.js";

/**
 * The height of the header the shell shows, desktop or mobile, the app's own snippet included (#2213). A title that
 * wraps at 200% text makes it taller than the token. `undefined` before the first measure (the server render) and
 * while no header shows: the stylesheet's own value then stands.
 */
export class ShellHeader {
	height = $state<number>();
	#sizes = new Map<Element, number>();

	watch = (el: Element) => {
		const ro = new ResizeObserver(([entry]) => entry && this.#set(el, observedBlockSize(entry)));
		ro.observe(el);
		return () => {
			ro.disconnect();
			this.#set(el, 0);
		};
	};

	#set(el: Element, height: number) {
		this.#sizes.set(el, height);
		this.height = Math.max(0, ...this.#sizes.values()) || undefined;
	}
}
