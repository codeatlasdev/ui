// Which form the conversation list takes, and when it loads: at once where it is a column, on demand where
// it is a sheet. Call at component init.
import { threadPanel } from "./parts.js";

/** The container width, in px, from which the list is a column (48rem, as in the stylesheet). */
const WIDE = 768;

export function useThreadPanel(has: () => boolean, root: () => HTMLElement | undefined) {
	let wide = $state(false);
	let sheet = $state(false);
	$effect(() => {
		const node = root();
		if (!node || !has() || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(() => {
			wide = node.clientWidth >= WIDE;
			if (wide) threadPanel.load();
		});
		observer.observe(node);
		return () => observer.disconnect();
	});
	return {
		get wide() {
			return wide;
		},
		get sheet() {
			return sheet;
		},
		set sheet(open) {
			sheet = open;
		},
		show() {
			threadPanel.load();
			sheet = true;
		},
	};
}
