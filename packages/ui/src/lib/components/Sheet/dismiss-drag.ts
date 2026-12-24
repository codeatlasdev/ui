// Drag to close for a panel placed by CSS alone (`Dialog` and `Drawer` with `mobile="sheet"`, #2839 #2840; a
// `Drawer` on the bottom, and on a side through `side-drag.ts`, #2866): the gesture of `Sheet` (from anywhere
// nothing can scroll that way, 30% of the panel or a flick), moving the panel itself. A touch only: a mouse drag
// selects text.
import { tick } from "svelte";
import { createVelocity } from "../../primitives/gesture.js";
import { type At, bodyDrag, type Keeps, leaves } from "./drag.js";

/** Edge to edge on the bottom, not the centred dialog a wide screen draws. */
const isSheet = (panel: HTMLElement) =>
	panel.offsetWidth >= (panel.offsetParent ?? document.documentElement).clientWidth;

/**
 * Puts the drag on `panel` and marks it `data-swipe`, which draws the handle. `enabled` is read at each touch.
 * `dismiss` is the panel's one close path: it may refuse (stay open), and the panel then springs back.
 */
export function dismissDrag(
	panel: HTMLElement,
	enabled: () => boolean,
	dismiss: () => void,
	/** Toward a side: 1 to the right, -1 to the left. The two functions read a touch for `bodyDrag`. */
	sign = 0,
	at?: At,
	keeps?: Keeps
) {
	const velocity = createVelocity();
	let from = 0;
	let by = 0;
	const rest = () => {
		delete panel.dataset.moving;
		panel.style.translate = "";
		panel.style.removeProperty("--ca-sheet-scrim");
	};
	panel.dataset.swipe = "";
	const size = () => (sign ? panel.offsetWidth : panel.offsetHeight);
	const drag = {
		enabled: () => (
			rest(),
			enabled() &&
				(!!sign || isSheet(panel)) &&
				!matchMedia("(prefers-reduced-motion: reduce)").matches
		),
		start(x: number, y: number, t: number) {
			from = y;
			by = 0;
			velocity.reset(x, y, t);
			panel.dataset.moving = "";
		},
		move(x: number, y: number, t: number) {
			velocity.push(x, y, t);
			by = Math.max(0, y - from);
			panel.style.translate = sign ? `${sign * by}px` : `0 ${by}px`;
			panel.style.setProperty("--ca-sheet-scrim", `${Math.max(0, 1 - by / size())}`);
		},
		end(cancelled: boolean) {
			if (cancelled || !leaves(by, size(), velocity.y)) return rest();
			dismiss();
			// The exit starts where the finger left it; a panel that stayed open goes back.
			void tick().then(() => panel.dataset.state === "open" && rest());
		},
	};
	return bodyDrag(drag, at, keeps)(panel);
}
