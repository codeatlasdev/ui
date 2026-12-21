import { attachable } from "./attachable.js";

/**
 * Press feedback for a tappable element that is not a `Button` (a mood picker, a message action): on a
 * touch screen (`hover: none`) it shrinks to `scale` while pressed and returns on release, like `Button`
 * does. With a hovering pointer or `prefers-reduced-motion: reduce` it never touches the transform. The
 * scale is the argument, else `--ca-press-scale` on the element, else 0.97 (Button's). For a smooth
 * press give the element `transition: scale var(--ca-duration-press)`.
 * @example `<button {@attach pressable()}>😀</button>` · `<button {@attach pressable(0.82)}>`
 */
export const pressable = /* @__PURE__ */ attachable<HTMLElement, number | undefined>(
	(node, scale) => {
		let value = scale;
		const press = () => {
			if (!matchMedia("(hover: none)").matches) return;
			if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
			const token = Number.parseFloat(getComputedStyle(node).getPropertyValue("--ca-press-scale"));
			node.style.scale = String(value ?? (Number.isFinite(token) ? token : 0.97));
		};
		const release = () => node.style.removeProperty("scale");
		const ends = ["pointerup", "pointercancel", "pointerleave"] as const;
		node.addEventListener("pointerdown", press);
		for (const e of ends) node.addEventListener(e, release);
		return {
			update(next) {
				value = next;
			},
			destroy() {
				node.removeEventListener("pointerdown", press);
				for (const e of ends) node.removeEventListener(e, release);
				release();
			},
		};
	}
);
