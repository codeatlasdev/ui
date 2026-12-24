// Drag down to close for a panel drawn as a bottom sheet by CSS alone (`Dialog` and `Drawer` with `mobile="sheet"`,
// #2839 #2840): the gesture of `Sheet` (from anywhere nothing can scroll up, 30% of the panel or a flick), moving the
// panel itself. A touch only: a mouse drag selects text.
import { tick } from "svelte";
import { commits, createVelocity } from "../../primitives/gesture.js";
import { mediaBelow } from "../Layout/breakpoints.js";
import { bodyDrag } from "./drag.js";

const DISMISS_RATIO = 0.3;
const DISMISS_VELOCITY = 0.5; // px/ms

/**
 * Puts the drag on `panel` and marks it `data-swipe`, which draws the handle. `enabled` is read at each touch.
 * `dismiss` is the panel's one close path: it may refuse (stay open), and the panel then springs back.
 */
export function dismissDrag(panel: HTMLElement, enabled: () => boolean, dismiss: () => void) {
	const velocity = createVelocity();
	let from = 0;
	let last = 0;
	const rest = () => {
		panel.removeAttribute("data-moving");
		panel.style.translate = "";
		panel.style.removeProperty("--ca-sheet-scrim");
	};
	panel.setAttribute("data-swipe", "");
	return bodyDrag({
		enabled: () => {
			rest();
			return (
				enabled() &&
				matchMedia(mediaBelow("md")).matches &&
				!matchMedia("(prefers-reduced-motion: reduce)").matches
			);
		},
		start(x, y, t) {
			from = last = y;
			velocity.reset(x, y, t);
			panel.setAttribute("data-moving", "");
		},
		move(x, y, t) {
			velocity.push(x, y, t);
			last = y;
			const dy = Math.max(0, y - from);
			const height = panel.getBoundingClientRect().height || 1;
			panel.style.translate = `0 ${dy}px`;
			panel.style.setProperty("--ca-sheet-scrim", `${Math.max(0, 1 - dy / height)}`);
		},
		end(cancelled) {
			const height = panel.getBoundingClientRect().height;
			if (cancelled || !commits(last - from, height * DISMISS_RATIO, velocity.y, DISMISS_VELOCITY))
				return rest();
			dismiss();
			// The exit starts where the finger left it; a panel that stayed open goes back.
			void tick().then(() => panel.dataset.state === "open" && rest());
		},
	})(panel);
}
