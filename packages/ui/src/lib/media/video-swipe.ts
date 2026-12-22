// ─── Swipe down to leave the immersive player ──────────────────────────────────

/** Pointer handlers of the frame: `drag(px)` while it follows the finger, `leave()` once it went far enough. */
export function createSwipe(active: () => boolean, drag: (px: number) => void, leave: () => void) {
	let from: number | null = null;
	let dy = 0;
	return {
		down(e: PointerEvent) {
			if (!active() || e.button > 0) return;
			if ((e.target as HTMLElement).closest(".ca-video__bar, .ca-video__close")) return;
			from = e.clientY;
			dy = 0;
		},
		move(e: PointerEvent) {
			if (from !== null) drag((dy = Math.max(0, e.clientY - from)));
		},
		up(e: PointerEvent) {
			if (from === null) return;
			from = null;
			const height = (e.currentTarget as HTMLElement).clientHeight || 800;
			if (dy > Math.min(160, height * 0.2)) leave();
			else drag(0);
		},
	};
}
