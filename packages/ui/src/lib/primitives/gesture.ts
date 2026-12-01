// ─── Swipe gestures: one drag tracker and one release verdict ────────────────
// Sheet (swipe to dismiss), PullToRefresh, the swipeAction and edgeSwipeBack actions all read a
// finger the same way: a press, a slop before it counts as a drag, an axis it must follow, a
// distance (or a flick) that commits it on release.

/**
 * Whether a release commits the swipe: it went at least `threshold` px, or (with `minVelocity`) it was
 * flicked faster than `minVelocity` px/ms. A drag that ended where it started never commits.
 */
export function commits(
	distance: number,
	threshold: number,
	velocity = 0,
	minVelocity = Number.POSITIVE_INFINITY
): boolean {
	return distance > 0 && (distance >= threshold || velocity > minVelocity);
}

/** Speed of the last segment of a drag in px/ms, per axis (what a release flick reads). */
export function createVelocity() {
	let x = 0;
	let y = 0;
	let t = 0;
	let vx = 0;
	let vy = 0;
	return {
		reset(px: number, py: number, pt: number) {
			x = px;
			y = py;
			t = pt;
			vx = vy = 0;
		},
		push(px: number, py: number, pt: number) {
			const dt = pt - t;
			if (dt > 0) {
				vx = (px - x) / dt;
				vy = (py - y) / dt;
			}
			x = px;
			y = py;
			t = pt;
		},
		get x() {
			return vx;
		},
		get y() {
			return vy;
		},
	};
}

/** Where a tracked drag is: offsets from the press, speed in px/ms, the pointer and the event. */
export interface DragSample {
	dx: number;
	dy: number;
	vx: number;
	vy: number;
	pointerType: string;
	event: PointerEvent;
}

export interface DragOptions {
	/** The axis the drag must follow; a press that first moves along the other one is a scroll, left alone. */
	axis: "x" | "y";
	/** Required sign of the move along `axis` (`1` right/down, `-1` left/up); the opposite way is left alone. */
	direction?: 1 | -1;
	/** Pixels before a press becomes a drag. Default 8. */
	slop?: number;
	/** An active drag that drifts further than this across the axis is cancelled. */
	maxCross?: number;
	/** Pointer types that can drag. Default every type. */
	pointerTypes?: readonly string[];
	/** Veto a press (edge zone, scrolled container, keyboard open…). */
	accept?: (e: PointerEvent) => boolean;
	/** The press became a drag. */
	onStart?: (d: DragSample) => void;
	onMove: (d: DragSample) => void;
	/** The finger lifted after a drag; the verdict (`commits`) is the caller's. */
	onEnd: (d: DragSample) => void;
	/** An active drag ended without a release: `pointercancel` or `maxCross`. */
	onCancel?: () => void;
}

/**
 * Tracks one-finger drags on `node`. A drag starts after `slop` px along `axis` (and `direction`), takes
 * pointer capture and stops the browser from scrolling (`touchmove` is cancelled, so give the node
 * `touch-action` for the other axis); a press that goes the other way is never taken. The click that
 * follows a drag is swallowed once. `read` is called on every event, so options may change under it.
 * Returns the cleanup.
 */
export function trackDrag(node: HTMLElement, read: () => DragOptions): () => void {
	interface Press {
		id: number;
		x: number;
		y: number;
		type: string;
		active: boolean;
		velocity: ReturnType<typeof createVelocity>;
	}
	let press: Press | null = null;
	let swallow = false;

	const sample = (p: Press, e: PointerEvent): DragSample => ({
		dx: e.clientX - p.x,
		dy: e.clientY - p.y,
		vx: p.velocity.x,
		vy: p.velocity.y,
		pointerType: p.type,
		event: e,
	});

	function finish(e: PointerEvent) {
		if (press?.active) {
			swallow = true;
			try {
				node.releasePointerCapture(e.pointerId);
			} catch {
				// Already released, or a synthetic pointer: nothing to give back.
			}
		}
		press = null;
	}

	function onDown(e: PointerEvent) {
		swallow = false;
		const o = read();
		if (press || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
		if (o.pointerTypes && !o.pointerTypes.includes(e.pointerType)) return;
		if (o.accept && !o.accept(e)) return;
		const velocity = createVelocity();
		velocity.reset(e.clientX, e.clientY, e.timeStamp);
		press = {
			id: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			type: e.pointerType,
			active: false,
			velocity,
		};
	}

	function onMove(e: PointerEvent) {
		if (!press || e.pointerId !== press.id) return;
		const o = read();
		press.velocity.push(e.clientX, e.clientY, e.timeStamp);
		const dx = e.clientX - press.x;
		const dy = e.clientY - press.y;
		const along = o.axis === "x" ? dx : dy;
		const cross = o.axis === "x" ? dy : dx;
		if (!press.active) {
			if (Math.hypot(dx, dy) < (o.slop ?? 8)) return;
			const wrongWay = o.direction !== undefined && Math.sign(along) !== o.direction;
			if (wrongWay || Math.abs(cross) > Math.abs(along)) {
				press = null; // a scroll or the other way: not ours
				return;
			}
			press.active = true;
			try {
				node.setPointerCapture(e.pointerId);
			} catch {
				// A synthetic pointer has nothing to capture; the events still reach the node.
			}
			o.onStart?.(sample(press, e));
		}
		if (o.maxCross !== undefined && Math.abs(cross) > o.maxCross) {
			finish(e);
			o.onCancel?.();
			return;
		}
		o.onMove(sample(press, e));
	}

	function onUp(e: PointerEvent) {
		if (!press || e.pointerId !== press.id) return;
		const o = read();
		const d = press.active ? sample(press, e) : null;
		finish(e);
		if (d) o.onEnd(d);
	}

	function onCancel(e: PointerEvent) {
		if (!press || e.pointerId !== press.id) return;
		const active = press.active;
		finish(e);
		if (active) read().onCancel?.();
	}

	// The browser may only scroll while the drag has not started; once it has, it must not.
	function onTouchMove(e: TouchEvent) {
		if (press?.active && e.cancelable) e.preventDefault();
	}

	function onClick(e: MouseEvent) {
		if (!swallow) return;
		swallow = false;
		e.stopImmediatePropagation();
		e.preventDefault();
	}

	node.addEventListener("pointerdown", onDown);
	node.addEventListener("pointermove", onMove);
	node.addEventListener("pointerup", onUp);
	node.addEventListener("pointercancel", onCancel);
	node.addEventListener("touchmove", onTouchMove, { passive: false });
	node.addEventListener("click", onClick, true);
	return () => {
		node.removeEventListener("pointerdown", onDown);
		node.removeEventListener("pointermove", onMove);
		node.removeEventListener("pointerup", onUp);
		node.removeEventListener("pointercancel", onCancel);
		node.removeEventListener("touchmove", onTouchMove);
		node.removeEventListener("click", onClick, true);
	};
}
