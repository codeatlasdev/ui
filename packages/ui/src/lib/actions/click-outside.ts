import { attachable } from "./attachable.js";

/**
 * Calls the handler when a click lands outside the element.
 * @example `<div {@attach clickOutside(() => (open = false))}>`
 */
export const clickOutside = /* @__PURE__ */ attachable<HTMLElement, () => void>((node, handler) => {
	let currentHandler = handler;

	function handleClick(event: MouseEvent) {
		if (!node.contains(event.target as Node)) {
			currentHandler?.();
		}
	}

	document.addEventListener("click", handleClick, true);

	return {
		update(newHandler: () => void) {
			currentHandler = newHandler;
		},
		destroy() {
			document.removeEventListener("click", handleClick, true);
		},
	};
});
