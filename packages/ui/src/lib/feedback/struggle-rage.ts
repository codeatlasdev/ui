// ─── Repeated clicks in one place ──────────────────────────────────────────────

/** `click()` counts; the `count`th on one target, within `windowMs` and `radius` of the first, fires. */
export function createRageClicks(
	{
		count = 3,
		windowMs = 800,
		radius = 40,
	}: { count?: number; windowMs?: number; radius?: number },
	fire: (target: unknown, count: number, at: number) => void
) {
	let clicks: { x: number; y: number; at: number }[] = [];
	let last: unknown;
	return {
		click(x: number, y: number, target: unknown, at: number) {
			if (target !== last) clicks = [];
			last = target;
			clicks.push({ x, y, at });
			// Only clicks that are still inside the window and the radius of the oldest one count.
			const first = () => clicks[0];
			while (
				clicks.length &&
				(at - first().at > windowMs || Math.hypot(x - first().x, y - first().y) > radius)
			)
				clicks.shift();
			if (clicks.length < count) return;
			const total = clicks.length;
			clicks = [];
			fire(target, total, at);
		},
		reset() {
			clicks = [];
		},
	};
}
