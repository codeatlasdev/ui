// Where a floating button of the site can sit on a product's screen without covering one of its controls.

export interface Span {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

// `rect.hit` is where a chart of the library answers a tap.
const CONTROLS =
	'a[href],button,input,select,textarea,summary,label,[role="button"],[role="tab"],[role="link"],[role="switch"],[role="checkbox"],[role="slider"],[role="menuitem"],[role="option"],[role="gridcell"][tabindex],rect.hit';

/**
 * The top nearest to `preferred`, between `min` and `max`, where a box `height` tall between `left` and `right`
 * touches none of `taken`; `null` when there is no room.
 */
export function freeTop(
	box: { left: number; right: number; height: number },
	range: { preferred: number; min: number; max: number },
	taken: readonly Span[]
): number | null {
	const column = taken.filter((t) => t.right > box.left && t.left < box.right);
	const free = (top: number) =>
		top >= range.min &&
		top <= range.max &&
		!column.some((t) => t.bottom > top && t.top < top + box.height);
	// Room starts or ends at the edge of a control, so those edges are the only places worth trying.
	const tries = [
		range.preferred,
		range.min,
		range.max,
		...column.flatMap((t) => [t.bottom, t.top - box.height]),
	].filter(free);
	tries.sort((a, b) => Math.abs(a - range.preferred) - Math.abs(b - range.preferred));
	return tries[0] ?? null;
}

/** The boxes of the controls a person can see, outside `own`. */
export function controlSpans(own: Element): Span[] {
	const spans: Span[] = [];
	for (const el of document.querySelectorAll(CONTROLS)) {
		if (
			own.contains(el) ||
			!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
		)
			continue;
		const r = el.getBoundingClientRect();
		if (r.width > 1 && r.height > 1) spans.push(r);
	}
	return spans;
}
