// ─── Where a layer's element sits, and the `inline` path (outside the stack) ──
import { anchorInline } from "./layer-anchor-inline.js";
import { anchorWithCss, anchorWithJs, type Placement, supportsAnchor } from "./layer-anchor.js";
import type { LayerHandle, LayerOptions } from "./layer.js";

/** Where an anchored layer sits: in its container (`inline`), with CSS anchor positioning, or with floating-ui. */
export function placeAnchored(node: HTMLElement, o: LayerOptions): Placement {
	const anchor = o.anchor;
	if (!(anchor instanceof HTMLElement)) return { update() {}, stop() {} };
	if (o.inline) return anchorInline(node, anchor, o);
	const mode = o.positioning ?? (supportsAnchor() ? "css" : "js");
	return mode === "css" ? anchorWithCss(node, anchor, o) : anchorWithJs(node, anchor, o);
}

/**
 * The `inline` path of `openLayer`: shows `el` where it is declared and reports nothing globally.
 * A `<dialog>` opens non-modally (`show()`), anything else is just positioned. Escape reports only
 * while focus is inside the element (a keydown listener on it, never on `document`), and there is no
 * outside-press or focus-out handling, no scroll lock, no trap and no `layerchange`.
 */
export function openInline(el: HTMLElement, options: LayerOptions): LayerHandle {
	const cleanups: Array<() => void> = [];
	let closed = false;
	if (el instanceof HTMLDialogElement) {
		const dialog = el;
		if (!dialog.open) dialog.show();
		const { initialFocus = "first", onOpen } = options;
		if (initialFocus instanceof HTMLElement) initialFocus.focus({ preventScroll: true });
		else if (initialFocus === "container" || initialFocus === false)
			dialog.focus({ preventScroll: true });
		onOpen?.(dialog);
		cleanups.push(() => {
			if (dialog.open) dialog.close();
		});
	}
	const placement = placeAnchored(el, options);
	cleanups.push(placement.stop);
	if (options.kind !== "hint" && options.escape !== false) {
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape" || e.defaultPrevented || options.closing?.()) return;
			e.stopPropagation();
			options.onDismiss?.("escape");
		};
		el.addEventListener("keydown", onKey);
		cleanups.push(() => el.removeEventListener("keydown", onKey));
	}
	return {
		update() {
			if (!closed) placement.update();
		},
		close() {
			if (closed) return;
			closed = true;
			while (cleanups.length) cleanups.pop()?.();
		},
	};
}
