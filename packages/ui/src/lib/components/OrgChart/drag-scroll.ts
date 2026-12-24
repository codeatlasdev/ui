import { attachable } from "../../actions/attachable.js";

/** A mouse drag on empty space scrolls the box; a finger already does. */
export const dragScroll = attachable((node: HTMLElement) => {
	const down = (e: PointerEvent) => {
		if (e.pointerType !== "mouse" || e.button !== 0) return;
		if ((e.target as Element).closest(".ca-org__card")) return;
		const move = (m: PointerEvent) => node.scrollBy(-m.movementX, -m.movementY);
		const up = () => {
			removeEventListener("pointermove", move);
			removeEventListener("pointerup", up);
		};
		addEventListener("pointermove", move);
		addEventListener("pointerup", up);
		e.preventDefault();
	};
	node.addEventListener("pointerdown", down);
	return { destroy: () => node.removeEventListener("pointerdown", down) };
});
