// The drag of a `Drawer` on a side, toward that side (#2866). Loaded when one opens.
import { dismissDrag as drag } from "./dismiss-drag.js";

export function dismissDrag(panel: HTMLElement, enabled: () => boolean, dismiss: () => void) {
	const sign = panel.matches(".ca-drawer--left") ? -1 : 1;
	return drag(
		panel,
		enabled,
		dismiss,
		sign,
		(t) => [t.clientY, sign * t.clientX],
		(el, style) => {
			if (style.touchAction === "pan-y") return el !== panel;
			const room = el.scrollWidth - el.clientWidth;
			return (
				/auto|scroll/.test(style.overflowX) && (sign > 0 ? el.scrollLeft : room - el.scrollLeft) > 0
			);
		}
	);
}
