/**
 * Dispatches one mouse pointer event on `el`, synchronously, with no Playwright round trip (#1428).
 *
 * Use it to arm a component timer while a fake clock is installed: during a locator action (`hover`,
 * `click`…) Vitest's browser runner advances the fake clock 50 ms for every 50 real ms the action takes
 * (`advanceFakeTimersWhilePending`), so a 150 ms timer armed by a hover that takes 60 ms under load is
 * already 50 ms old before the test advances anything, and "still closed after 149 ms" flakes.
 * `enter`/`leave` events do not bubble, like the browser's; the others do (Svelte delegates them).
 */
export function pointer(
	el: Element,
	type: `pointer${string}` | `mouse${string}`,
	init: MouseEventInit = {}
): void {
	const bubbles = !/(enter|leave)$/.test(type);
	const rect = el.getBoundingClientRect();
	const opts = {
		bubbles,
		cancelable: true,
		composed: true,
		clientX: rect.left + rect.width / 2,
		clientY: rect.top + rect.height / 2,
		...init,
	};
	el.dispatchEvent(
		type.startsWith("pointer")
			? new PointerEvent(type, { pointerType: "mouse", isPrimary: true, ...opts })
			: new MouseEvent(type, opts)
	);
}
