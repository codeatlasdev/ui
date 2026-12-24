// A card dragged by its grip onto another card, or onto the top-level strip.
import { attachable } from "../../actions/attachable.js";

export interface OrgDrag {
	id: string;
	x: number;
	y: number;
	/** The card under the pointer; `null`: the top-level strip; `undefined`: nothing to drop on. */
	over: string | null | undefined;
}

export function orgDrag(opts: { move: (id: string, to: string | null) => void }) {
	let drag = $state.raw<OrgDrag>();
	let dragged = false; // the click that follows a drag must not open the list

	const attach = attachable((root: HTMLElement) => {
		let from: { id: string; x: number; y: number } | undefined;
		const stop = () => {
			from = drag = undefined;
			removeEventListener("pointermove", moveTo);
			removeEventListener("pointerup", up);
			removeEventListener("pointercancel", stop);
			removeEventListener("keydown", escape, true);
		};
		const moveTo = (e: PointerEvent) => {
			if (!from || (!drag && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6)) return;
			dragged = true;
			const hit = document.elementFromPoint?.(e.clientX, e.clientY);
			const card =
				hit && root.contains(hit)
					? hit.closest<HTMLElement>("[data-node-id], [data-org-top]")
					: null;
			drag = {
				id: from.id,
				x: e.clientX,
				y: e.clientY,
				over: card ? (card.dataset.nodeId ?? null) : undefined,
			};
			// Near an edge of the chart, the chart follows.
			const view = root.querySelector<HTMLElement>(".ca-org__view");
			const box = view?.getBoundingClientRect();
			if (box)
				view!.scrollBy?.(
					e.clientX > box.right - 40 ? 16 : e.clientX < box.left + 40 ? -16 : 0,
					e.clientY > box.bottom - 40 ? 16 : e.clientY < box.top + 40 ? -16 : 0
				);
		};
		const up = () => {
			if (drag && drag.over !== undefined) opts.move(drag.id, drag.over);
			stop();
		};
		const escape = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return;
			e.preventDefault();
			e.stopPropagation();
			stop();
		};
		const down = (e: PointerEvent) => {
			const grip = (e.target as Element).closest<HTMLElement>("[data-org-grip]");
			dragged = false;
			if (!grip || e.button !== 0) return;
			from = { id: grip.dataset.orgGrip!, x: e.clientX, y: e.clientY };
			addEventListener("pointermove", moveTo);
			addEventListener("pointerup", up);
			addEventListener("pointercancel", stop);
			addEventListener("keydown", escape, true);
		};
		root.addEventListener("pointerdown", down);
		return { destroy: () => (stop(), root.removeEventListener("pointerdown", down)) };
	});

	return {
		attach,
		get current() {
			return drag;
		},
		justDragged: () => dragged,
	};
}
