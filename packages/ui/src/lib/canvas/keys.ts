import { ZOOM_STEP } from "./core/camera.js";
import { type Direction, nearestInDirection, readingOrder } from "./core/select.js";
import type { Rect } from "./core/types.js";
import type { CanvasState } from "./state.svelte.js";

const ARROWS: Record<string, Direction> = {
	ArrowUp: "up",
	ArrowDown: "down",
	ArrowLeft: "left",
	ArrowRight: "right",
};

/** A key meant for a form control or an editable inside a node is never a canvas shortcut. */
export function isTyping(target: EventTarget | null): boolean {
	return (
		target instanceof Element &&
		target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']") !==
			null
	);
}

/**
 * The keyboard model of the canvas. Returns true when the key was used (the caller prevents the default).
 * One tab stop (the focused node); arrows move spatially, Alt+arrows move the node, Space selects,
 * Enter opens, Delete removes, C connects, +/-/F zoom, Control Z undoes.
 */
export function handleKey(s: CanvasState, e: KeyboardEvent): boolean {
	if (isTyping(e.target)) return false;
	const mod = e.ctrlKey || e.metaKey;
	const key = e.key;
	const nodes = s.o.doc().nodes;
	const onNode = (e.target as Element | null)?.closest("[data-ca-canvas-node]") ?? null;
	const focused = s.focusId ? s.nodeById.get(s.focusId) : undefined;

	if (s.connect && !s.connect.preview) {
		if (key === "Escape") {
			s.cancelConnect();
			return true;
		}
		if (key === "Enter") {
			s.confirmConnect();
			return true;
		}
		const across = key === "ArrowRight" || key === "ArrowLeft";
		if (across || key === "ArrowDown" || key === "ArrowUp") {
			const forward = key === "ArrowRight" || key === "ArrowDown";
			s.stepConnect(across ? "target" : "output", forward ? 1 : -1);
			return true;
		}
		if (key === "Tab") s.cancelConnect(false);
		else return false;
	}

	if (mod && !e.altKey && (key.toLowerCase() === "z" || key.toLowerCase() === "y")) {
		if (key.toLowerCase() === "y" || e.shiftKey) s.redo();
		else s.undo();
		return true;
	}
	if (mod && key.toLowerCase() === "a") {
		s.select(nodes.map((n) => n.id));
		return true;
	}
	if (mod) return false;

	const dir = ARROWS[key];
	if (dir) {
		if (e.altKey) {
			if (!onNode && !s.o.selected().length) return false;
			const step = e.shiftKey ? 10 : 1;
			s.moveByKeys(
				dir === "left" ? -step : dir === "right" ? step : 0,
				dir === "up" ? -step : dir === "down" ? step : 0
			);
			return true;
		}
		if (!onNode && !s.focusId) {
			const first = s.tabStop;
			if (!first) return false;
			void s.focusNode(first);
			return true;
		}
		if (!focused) return false;
		const others = nodes
			.filter((n) => n.id !== focused.id)
			.map((n) => ({ id: n.id, rect: n as Rect }));
		const next = nearestInDirection(focused, dir, others);
		if (next) void s.focusNode(next);
		return true;
	}

	switch (key) {
		case "Home":
		case "End":
		case "PageUp":
		case "PageDown": {
			const order = readingOrder(nodes.map((n) => ({ id: n.id, rect: n as Rect })));
			if (order.length === 0) return false;
			const at = order.findIndex((n) => n.id === s.focusId);
			const to =
				key === "Home"
					? 0
					: key === "End"
						? order.length - 1
						: Math.min(order.length - 1, Math.max(0, at + (key === "PageDown" ? 1 : -1)));
			void s.focusNode(order[to].id);
			return true;
		}
		case " ":
			if (!onNode || !focused) return false;
			if (!e.repeat) {
				s.select(
					[focused.id],
					e.shiftKey || e.ctrlKey
						? "toggle"
						: s.selectedSet.has(focused.id) && s.o.selected().length === 1
							? "toggle"
							: "set"
				);
			}
			return true;
		case "Enter":
			if (!focused || !onNode) return false;
			s.o.onopen(focused);
			return true;
		case "Delete":
		case "Backspace":
			if (s.o.readonly() || (!s.o.selected().length && !focused)) return false;
			s.deleteSelection();
			return true;
		case "Escape":
			if (s.o.selected().length) {
				s.select([]);
				return true;
			}
			return false;
		case "c":
		case "C":
			if (!focused || !onNode) return false;
			s.startConnect(focused.id);
			return true;
		case "+":
		case "=":
			s.zoomBy(ZOOM_STEP);
			return true;
		case "-":
		case "_":
			s.zoomBy(1 / ZOOM_STEP);
			return true;
		case "f":
		case "F":
			s.fit();
			return true;
		case "0":
			s.zoomBy(1 / s.o.camera().z);
			return true;
		default:
			return false;
	}
}
