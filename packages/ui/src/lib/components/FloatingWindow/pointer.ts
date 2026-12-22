/** Follows one pointer from a press to its release, in offsets from the press; `end` also gets the event. */
export function follow(
	e: PointerEvent,
	move: (dx: number, dy: number, e: PointerEvent) => void,
	end: (e: PointerEvent) => void
): void {
	const node = e.currentTarget as HTMLElement;
	const id = e.pointerId;
	const x = e.clientX;
	const y = e.clientY;
	e.preventDefault();
	try {
		node.setPointerCapture(id);
	} catch {
		// A synthetic pointer has nothing to capture; its events still reach the node.
	}
	const onMove = (m: PointerEvent) => m.pointerId === id && move(m.clientX - x, m.clientY - y, m);
	const onEnd = (u: PointerEvent) => {
		if (u.pointerId !== id) return;
		node.removeEventListener("pointermove", onMove);
		node.removeEventListener("pointerup", onEnd);
		node.removeEventListener("pointercancel", onEnd);
		end(u);
	};
	node.addEventListener("pointermove", onMove);
	node.addEventListener("pointerup", onEnd);
	node.addEventListener("pointercancel", onEnd);
}
