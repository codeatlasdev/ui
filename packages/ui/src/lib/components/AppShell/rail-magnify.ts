/** Dock magnification: the scale of a glyph for the cursor's `mouseY`, 1.35 under it and 1 from 72px away. */
export function dockScale(el: HTMLElement | null | undefined, mouseY: number): number {
	if (!el || mouseY === Infinity) return 1;
	const { top, height } = el.getBoundingClientRect();
	return 1 + 0.35 * Math.max(0, 1 - Math.abs(mouseY - top - height / 2) / 72);
}
