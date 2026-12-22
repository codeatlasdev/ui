// ─── Repeated clicks on a control that is off ──────────────────────────────────

const DISABLED =
	'button:disabled, input:disabled, select:disabled, textarea:disabled, [aria-disabled="true"]';

/**
 * The disabled control under a pointer or click event. A disabled control may let the pointer through
 * (`pointer-events: none`, as `Button` does), so its place is checked among the target's descendants too.
 */
export function disabledUnder(e: MouseEvent): Element | null {
	const target = e.target as Element;
	const own = target.closest?.(DISABLED);
	if (own) return own;
	// A keyboard click has no place.
	if (e.type === "click" && e.detail === 0) return null;
	for (const el of target.querySelectorAll?.(DISABLED) ?? []) {
		const r = el.getBoundingClientRect();
		if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom)
			return el;
	}
	return null;
}

/** `press()` counts; the `count`th within `windowMs` fires, once per control. */
export function createDisabledClicks(
	{ count = 2, windowMs = 3000 }: { count?: number; windowMs?: number },
	fire: (target: Element, count: number, at: number) => void
) {
	let last: Element | undefined;
	let times: number[] = [];
	let signalled = new WeakSet<Element>();
	return {
		press(control: Element, at: number) {
			if (control !== last) times = [];
			last = control;
			times = times.filter((t) => at - t <= windowMs);
			times.push(at);
			if (times.length < count || signalled.has(control)) return;
			signalled.add(control);
			fire(control, times.length, at);
		},
		reset() {
			times = [];
			signalled = new WeakSet();
		},
	};
}
