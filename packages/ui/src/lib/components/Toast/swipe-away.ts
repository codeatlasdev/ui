import { commits, trackDrag } from "../../primitives/gesture.js";

// A finger flicks the toast away (#2842): towards the edge it came from, or sideways. Past half its height (or a
// third of its width), or flicked, it goes; otherwise it returns. A tap on a button stays a tap.
export const swipeAway =
	(dismissible: boolean, onclose: () => void, hold: (held: boolean) => void) =>
	(node: HTMLElement) => {
		if (!dismissible) return;
		const edge: 1 | -1 = node.closest(".ca-toaster--top") ? -1 : 1;
		let gone = false;
		const put = (x: number, y: number) => {
			node.style.setProperty("--ca-x-toast-x", `${x}px`);
			node.style.setProperty("--ca-x-toast-y", `${y}px`);
		};
		const settle = (dismiss: boolean) => {
			node.removeAttribute("data-dragging");
			if (!dismiss) put(0, 0);
			else if (!gone) {
				gone = true;
				onclose();
			}
			hold(false);
		};
		const track = (axis: "x" | "y") =>
			trackDrag(node, () => ({
				axis,
				direction: axis === "y" ? edge : undefined,
				pointerTypes: ["touch", "pen"],
				onStart: () => {
					node.setAttribute("data-dragging", "");
					hold(true);
				},
				onMove: ({ dx, dy }) =>
					put(axis === "x" ? dx : 0, axis === "y" ? edge * Math.max(0, edge * dy) : 0),
				onEnd: ({ dx, dy, vx, vy }) =>
					settle(
						axis === "x"
							? commits(Math.abs(dx), node.offsetWidth / 3, Math.sign(dx) * vx, 0.5)
							: commits(edge * dy, node.offsetHeight / 2, edge * vy, 0.5)
					),
				onCancel: () => settle(false),
			}));
		const stop = [track("x"), track("y")];
		return () => stop.forEach((off) => off());
	};
