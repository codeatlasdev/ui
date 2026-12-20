// The master column's width under `MasterDetail resizable`: a drag or arrow key on the splitter sets it, it is
// saved to `localStorage` under `persist` and restored on mount, and `onresize` gets it once it settles.
import { storageGet, storageSet } from "../../utils/local-storage.js";

/** Narrowest master and narrowest rest (detail) a resize leaves, px. */
const MIN_LIST = 160;
const MIN_REST = 240;

export class ListWidth {
	/** px once a resize happened (or a saved value was restored); `undefined` keeps the `listWidth` prop. */
	px = $state<number | undefined>();

	constructor(
		private readonly persist: string | undefined,
		private readonly onresize: ((px: number) => void) | undefined,
		/** The component's width, px: the master stops `MIN_REST` short of it. */
		private readonly total: () => number,
		/** The master column's rendered width, px, for the first key press. */
		private readonly current: () => number
	) {
		// A number below the floor is a stale or hand-edited value.
		const saved = persist ? storageGet<unknown>(persist, null) : null;
		if (typeof saved === "number" && Number.isFinite(saved) && saved >= MIN_LIST) this.px = saved;
	}

	private clamp(px: number) {
		return Math.min(Math.max(px, MIN_LIST), this.total() - MIN_REST);
	}

	private settle() {
		if (this.px === undefined) return;
		const px = Math.round(this.px);
		if (this.persist) storageSet(this.persist, px);
		this.onresize?.(px);
	}

	/** Left/Right arrows on the splitter, Shift for a bigger step. */
	key = (e: KeyboardEvent) => {
		const step = e.shiftKey ? 48 : 16;
		const from = this.px ?? this.current();
		if (e.key === "ArrowLeft") this.px = this.clamp(from - step);
		else if (e.key === "ArrowRight") this.px = this.clamp(from + step);
		else return;
		e.preventDefault();
		this.settle();
	};

	/** A drag on the splitter, measured from `left` (the component's left edge, px). */
	pointer = (e: PointerEvent, left: number) => {
		const handle = e.currentTarget as HTMLElement;
		handle.setPointerCapture(e.pointerId);
		const move = (ev: PointerEvent) => (this.px = this.clamp(ev.clientX - left));
		const up = () => {
			this.settle();
			handle.removeEventListener("pointermove", move);
			handle.removeEventListener("pointerup", up);
			handle.removeEventListener("pointercancel", up);
		};
		handle.addEventListener("pointermove", move);
		handle.addEventListener("pointerup", up);
		handle.addEventListener("pointercancel", up);
	};
}
